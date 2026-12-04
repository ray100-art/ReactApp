const assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), ts = require('typescript');
let calls = [], response = { data: [], error: null }, pages = [], filters = [];
const query = {
 select() { return this; }, eq(...args) { filters.push(args); return this; }, order() { return this; },
 async range(start, end) { calls.push([start,end]); return pages.shift() || response; },
 async maybeSingle() { return response; }
};
const context = { exports: {}, require: () => ({ supabase: {
 from(name) { assert.equal(name, 'wishlist'); return query; },
 async rpc(name,args) { calls.push({name,args}); return response; }
} }) };
vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/data/wishlist-api.ts','utf8'), {compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,context);
const api=context.exports;
(async()=>{
 response={data:null,error:null};
 assert.equal(await api.isWishlisted('u1','p1'),false);
 response.data={product_id:'p1'};
 assert.equal(await api.isWishlisted('u1','p1'),true);
 assert.ok(filters.some(([key,value])=>key==='user_id' && value==='u1'));
 calls=[];
 await api.setWishlisted('p1',true); await api.setWishlisted('p1',false);
 assert.equal(calls[0].name,'set_wishlist'); assert.equal(calls[0].args.p_saved,true); assert.equal(calls[1].args.p_saved,false);
 calls=[];
 pages=[{data:Array.from({length:100},(_,i)=>({product_id:String(i),products:null})),error:null},{data:[{product_id:'last',products:null}],error:null}];
 const rows=await api.getWishlist('u1'); assert.equal(rows.length,101); assert.equal(rows[100].products,null); assert.deepEqual(calls,[[0,99],[100,199]]);
 response={data:null,error:{message:'network'}};
 await assert.rejects(api.getWishlist('u1')); await assert.rejects(api.isWishlisted('u1','p1')); await assert.rejects(api.setWishlisted('p1',true));
 console.log('PASS: user scoping, saved state, save/remove payloads, pagination, unavailable products, network errors');
})().catch(e=>{console.error(e);process.exitCode=1;});
