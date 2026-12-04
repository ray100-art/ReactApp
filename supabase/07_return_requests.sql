-- Run in Supabase SQL Editor after 01_schema.sql.
-- Whole-order requests only. Approval and refunds are handled by staff.
begin;
create table if not exists public.return_requests (
 id uuid primary key default gen_random_uuid(),
 order_id uuid not null unique references public.orders(id),
 user_id uuid not null references auth.users(id) on delete cascade,
 reason text not null check(reason in ('damaged','wrong_item','missing_items','not_as_described','other')),
 notes text not null check(length(trim(notes)) between 10 and 1000),
 status text not null default 'requested' check(status in ('requested','approved','declined','received','refunded')),
 created_at timestamptz not null default now()
);
alter table public.return_requests enable row level security;
drop policy if exists "Read own return requests" on public.return_requests;
create policy "Read own return requests" on public.return_requests for select to authenticated using ((select auth.uid())=user_id);
revoke all on public.return_requests from anon,authenticated;
grant select on public.return_requests to authenticated;
create or replace function public.request_return(p_order_number text,p_reason text,p_notes text)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); v_order public.orders; v_id uuid;
begin
 if v_user is null then raise exception 'Please sign in again'; end if;
 select * into v_order from public.orders where order_number=p_order_number and user_id=v_user for update;
 if not found then raise exception 'Order not found'; end if;
 if v_order.status <> 'delivered' then raise exception 'Only delivered orders can be submitted for return review'; end if;
 if exists(select 1 from public.return_requests where order_id=v_order.id) then raise exception 'A return request already exists for this order'; end if;
 insert into public.return_requests(order_id,user_id,reason,notes) values(v_order.id,v_user,p_reason,trim(p_notes)) returning id into v_id;
 return v_id;
end;
$$;
revoke all on function public.request_return(text,text,text) from public,anon;
grant execute on function public.request_return(text,text,text) to authenticated;
commit;
