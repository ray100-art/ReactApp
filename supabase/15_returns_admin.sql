-- Admin handling of return requests.
-- Run once in the Supabase SQL Editor after 14_order_admin.sql.
--
-- admin_set_return_status allows only:
--   Requested -> Approved, Declined
--   Approved  -> Received (optionally putting the units back into stock)
--   Received  -> Refunded (recorded only: payments aren't connected yet)
-- Every change and its note go into return_events, which only admins can
-- read. (Customers can read their own return request, so staff notes are
-- kept off it.)
begin;

alter table public.return_requests add column if not exists updated_at timestamptz;
update public.return_requests set updated_at = created_at where updated_at is null;
alter table public.return_requests alter column updated_at set default now();
alter table public.return_requests alter column updated_at set not null;

-- Whether the returned units went back into stock (so it can't happen twice)
alter table public.return_requests add column if not exists restocked boolean not null default false;

create table if not exists public.return_events (
  id          bigint generated always as identity primary key,
  return_id   uuid not null references public.return_requests (id) on delete cascade,
  from_status text not null,
  to_status   text not null,
  note        text,
  restocked   boolean not null default false,
  actor       uuid,
  created_at  timestamptz not null default now()
);
create index if not exists return_events_return_idx on public.return_events (return_id, created_at);

alter table public.return_events enable row level security;
revoke all on public.return_events from anon, authenticated;
grant select on public.return_events to authenticated;
drop policy if exists "Admins can view return history" on public.return_events;
create policy "Admins can view return history"
  on public.return_events for select to authenticated using ((select public.is_admin()));

create or replace function public.admin_set_return_status(
  p_return_id uuid,
  p_status    text,
  p_note      text,
  p_restock   boolean
)
returns public.return_requests
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_return  public.return_requests;
  v_from    text;
  v_allowed text[];
  v_restock boolean := coalesce(p_restock, false);
  v_note    text := nullif(left(trim(coalesce(p_note, '')), 300), '');
begin
  perform public.require_admin();

  select * into v_return from public.return_requests where id = p_return_id for update;
  if not found then
    raise exception 'Return request not found';
  end if;
  v_from := v_return.status;

  v_allowed := case v_from
    when 'requested' then array['approved', 'declined']
    when 'approved'  then array['received']
    when 'received'  then array['refunded']
    else array[]::text[]
  end;
  if p_status is null or not (p_status = any (v_allowed)) then
    raise exception 'A return that is % can''t be changed to %', v_from, coalesce(p_status, '?');
  end if;
  if p_status = 'declined' and v_note is null then
    raise exception 'Add a note saying why the return is declined';
  end if;
  if v_restock and p_status <> 'received' then
    raise exception 'Units can only go back into stock when the return is received';
  end if;

  -- Received goods in good condition go back on the shelf
  if v_restock then
    perform public.set_stock_context('return', v_return.order_id, v_note);
    update public.products p
    set stock = p.stock + i.quantity, updated_at = now()
    from (
      select product_id, sum(quantity)::integer as quantity
      from public.order_items
      where order_id = v_return.order_id
      group by product_id
    ) i
    where p.id = i.product_id;
    perform public.set_stock_context(null, null, null);
  end if;

  update public.return_requests
  set status = p_status,
      restocked = restocked or v_restock,
      updated_at = now()
  where id = p_return_id
  returning * into v_return;

  insert into public.return_events (return_id, from_status, to_status, note, restocked, actor)
  values (p_return_id, v_from, p_status, v_note, v_restock, auth.uid());

  return v_return;
end;
$$;
revoke execute on function public.admin_set_return_status(uuid, text, text, boolean) from public, anon;
grant execute on function public.admin_set_return_status(uuid, text, text, boolean) to authenticated;

commit;
