// Run: node scripts/check-addresses.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
function load(path, dependencies) {
  const source = ts.transpileModule(fs.readFileSync(path, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const context = { exports: {}, require: name => {
    if (!(name in dependencies)) throw new Error('Unexpected import: ' + name);
    return dependencies[name];
  }};
  vm.runInNewContext(source, context);
  return context.exports;
}
const validation = load('src/utils/validation.ts', {});
let calls = [], failure = false;
const row = { id: 'address-1', label: 'Home', recipient_name: 'Jane Wanjiku', phone: '0712345678',
  town: 'Nairobi', address_details: 'Building A, 2nd floor', is_default: true };
const db = {
  async rpc(name, args) { calls.push({name, args}); return {error: failure ? {message: 'Database unavailable'} : null}; },
  from(table) {
    assert.equal(table, 'saved_addresses');
    const query = { select() { return this; }, eq(column, value) { assert.equal(column, 'user_id'); assert.equal(value, 'user-1'); return this; },
      order() { return this; }, then(resolve) { return Promise.resolve({data: [row], error: failure ? {} : null}).then(resolve); } };
    return query;
  },
};
const api = load('src/data/addresses-api.ts', {'@/lib/supabase': {supabase: db}, '@/utils/validation': validation});
const valid = {label:'Home', fullName:'Jane Wanjiku', phone:'0712 345 678', town:'Nairobi', details:'Building A, 2nd floor', isDefault:true};
(async () => {
  assert.equal(Object.keys(api.validateAddress(valid)).length, 0);
  for (const phone of ['+254712345678','254112345678','0112345678']) assert.equal(api.validateAddress({...valid,phone}).phone, undefined);
  for (const phone of ['1234', '+15551234567', '07123456789']) assert.ok(api.validateAddress({...valid,phone}).phone);
  for (const [field,value] of [['label',' '],['label','a'.repeat(31)],['fullName','A'],['fullName','a'.repeat(101)],['town',' '],['town','a'.repeat(101)],['details','door'],['details','a'.repeat(301)]]) assert.ok(api.validateAddress({...valid,[field]:value})[field]);
  await assert.rejects(api.saveAddress({...valid,phone:'123'}));
  assert.equal(calls.length,0);
  await api.saveAddress({...valid,label:' Home '});
  assert.equal(calls[0].args.p_id,null);
  assert.equal(calls[0].args.p_phone,'0712345678');
  assert.equal(calls[0].args.p_label,'Home');
  await api.saveAddress(valid,'address-1');
  assert.equal(calls[1].args.p_id,'address-1');
  const addresses = await api.getAddresses('user-1');
  assert.equal(addresses[0].fullName,'Jane Wanjiku');
  assert.equal(addresses[0].isDefault,true);
  await api.deleteAddress('address-1');
  assert.equal(calls[2].name,'delete_address');
  failure=true;
  await assert.rejects(api.getAddresses('user-1'));
  await assert.rejects(api.saveAddress(valid));
  await assert.rejects(api.deleteAddress('address-1'));
  console.log('PASS: address validation, normalization, create/edit/delete RPCs, user filtering, mapping and failure handling.');
})().catch(error => { console.error(error); process.exitCode=1; });
