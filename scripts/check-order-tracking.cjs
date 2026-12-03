const fs=require('fs'),vm=require('vm'),ts=require('typescript'),assert=require('assert/strict');
function load(file,deps={}){const ctx={exports:{},require:n=>deps[n]};vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,ctx);return ctx.exports;}
const stages=load('src/data/order-stages.ts');
assert.equal(stages.getOrderStage('bogus').id,'all');
for(const [key,status] of [['to-pay','Awaiting payment'],['to-ship','Processing'],['to-receive','Shipped'],['received','Delivered'],['cancelled','Cancelled']]) assert.equal(stages.getOrderStage(key).status,status);
assert.equal(stages.getDeliverySteps('Cancelled').length,0);
assert.equal(stages.getDeliverySteps('Awaiting payment').length,0);
assert.equal(stages.getDeliverySteps('Shipped')[2].state,'current');
assert.equal(stages.getDeliverySteps('Delivered')[3].state,'current');
let calls=0,fail=false;
const db={from(){return {select(){return this},order(){return this},async range(start,end){calls++;return {error:fail?{message:'network failed'}:null,data:Array.from({length:Math.max(0,Math.min(end+1,151)-start)},(_,i)=>({order_number:'SK-'+(start+i),created_at:'2026-01-01',status:['pending_payment','processing','shipped','delivered','cancelled'][(start+i)%5],order_items:[]}))};}};}};
const api=load('src/data/orders-api.ts',{'@/lib/supabase':{supabase:db},'./shop-api':{photoFromPath:()=>undefined}});
(async()=>{const orders=await api.getMyOrders();assert.equal(orders.length,151);assert.equal(calls,2);assert.equal(new Set(orders.map(o=>o.id)).size,151);assert.equal(orders[3].status,'Delivered');fail=true;await assert.rejects(api.getMyOrders());console.log('PASS: stage mapping, cancelled/unpaid progress, 151-order pagination and request errors');})().catch(e=>{console.error(e);process.exitCode=1;});
