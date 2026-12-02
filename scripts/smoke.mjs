import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

const base=process.env.DSTORE_URL||'http://localhost:3000';
async function request(path,method='GET',body,headers={}) {
 const response=await fetch(base+path,{method,headers:{...(method!=='GET'?{Origin:base}:{}),...(body?{'Content-Type':'application/json'}:{}),...headers},body:body?JSON.stringify(body):undefined});
 return {status:response.status,data:await response.json(),cookie:response.headers.get('set-cookie'),headers:response.headers};
}
const bootstrap=await request('/api/bootstrap'); assert.equal(bootstrap.status,200);
assert.equal(bootstrap.data.products.length>=24,true);
assert.equal((await fetch(base+'/data/dstore.sqlite')).status,404);
const product=bootstrap.data.products.find(x=>x.id==='cold-coffee');
const earphones=bootstrap.data.products.find(x=>x.id==='earphones');
const before=product.stock;
const payload={name:'Smoke Test Student',mobile:'9999999999',blockId:'eng',floorId:'eng-2',roomId:'eng-2-room-204',note:'Wait outside',windowId:'asap',cart:[{id:product.id,quantity:1,pricePaise:product.pricePaise}],idempotencyKey:randomUUID()};

console.log('Destination and window validation');
assert.equal((await request('/api/orders','POST',{...payload,idempotencyKey:randomUUID(),roomId:'arbitrary-address'})).status,400);
assert.equal((await request('/api/orders','POST',{...payload,idempotencyKey:randomUUID(),floorId:'eng-1'})).status,400);
assert.equal((await request('/api/orders','POST',{...payload,idempotencyKey:randomUUID(),blockId:'science',floorId:'science-2',roomId:'science-2-lab-212'})).status,400);
assert.equal((await request('/api/orders','POST',{...payload,idempotencyKey:randomUUID(),windowId:'unavailable'})).status,400);
assert.equal((await request('/api/orders','POST',{...payload,idempotencyKey:randomUUID(),cart:[{id:product.id,quantity:1,pricePaise:String(product.pricePaise)}]})).status,400);
assert.equal((await fetch(base+'/api/orders',{method:'POST',headers:{Origin:base,'Content-Type':'application/json'},body:JSON.stringify({...payload,note:'x'.repeat(17*1024)})})).status,413);

console.log('Staff authorization');
assert.equal((await request('/api/staff/orders')).status,401);
assert.equal((await request('/api/staff/inventory')).status,401);
assert.equal((await request('/api/staff/inventory','PATCH',{id:earphones.id,stock:1,available:true})).status,401);
assert.equal((await request('/api/staff/login','POST',{password:'wrong'},{Origin:'https://elsewhere.example'})).status,403);
const login=await request('/api/staff/login','POST',{password:process.env.STAFF_PASSWORD||'demo-staff-123'});
assert.equal(login.status,200);const cookie=login.cookie.split(';')[0];
const auth={Cookie:cookie};
assert.match(login.cookie,/HttpOnly/);
assert.match(login.cookie,/SameSite=strict/i);
assert.equal((await request('/api/staff/orders','GET',undefined,auth)).status,200);
assert.equal((await request('/api/staff/inventory','PATCH',{id:earphones.id,stock:1,available:true},{...auth,Origin:'https://elsewhere.example'})).status,403);
assert.equal((await request('/api/staff/orders/1','PATCH',{status:'accepted'},{...auth,Origin:'https://elsewhere.example'})).status,403);
assert.equal((await request('/api/orders','POST',payload,{Origin:'https://elsewhere.example'})).status,403);
console.log('Inventory visibility');
assert.equal((await request('/api/staff/inventory','PATCH',{id:earphones.id,stock:earphones.stock,available:false},auth)).status,200);
assert.equal((await request('/api/bootstrap')).data.products.find(x=>x.id===earphones.id).available,false);
assert.equal((await request('/api/staff/inventory','PATCH',{id:earphones.id,stock:earphones.stock,available:true},auth)).status,200);

if(!bootstrap.data.isOpen) {console.log('Ordering closed; transactional checks skipped until operating hours.');process.exit(0)}

console.log('Stock and price recheck');
const oversell=await request('/api/orders','POST',{...payload,idempotencyKey:randomUUID(),cart:[{id:earphones.id,quantity:Math.min(20,earphones.stock+1),pricePaise:earphones.pricePaise}]});
assert.equal(oversell.status,409);
assert.equal((await request('/api/orders','POST',{...payload,idempotencyKey:randomUUID(),cart:[{id:product.id,quantity:1,pricePaise:0}]})).status,409);

console.log('Idempotency, tracking, staff visibility, and cancellation');
const placed=await request('/api/orders','POST',payload);assert.equal(placed.status,201);
const duplicate=await request('/api/orders','POST',payload);assert.equal(duplicate.status,200);assert.equal(duplicate.data.order.reference,placed.data.order.reference);
const tracked=await request('/api/track/'+placed.data.order.trackingToken);assert.equal(tracked.status,200);assert.equal(tracked.data.order.mobile,undefined);assert.equal(tracked.data.order.studentName,undefined);assert.equal(tracked.data.order.handoffNote,undefined);assert.equal(tracked.data.order.trackingToken,undefined);assert.equal(tracked.data.order.destination,'Engineering Block · Room 204');
assert.match(tracked.headers.get('cache-control'),/no-store/);assert.equal(tracked.headers.get('referrer-policy'),'no-referrer');
const orders=await request('/api/staff/orders','GET',undefined,auth);assert.equal(orders.data.orders.filter(x=>x.reference===placed.data.order.reference).length,1);
assert.equal((await request('/api/bootstrap')).data.products.find(x=>x.id===product.id).stock,before-1);
const id=orders.data.orders.find(x=>x.reference===placed.data.order.reference).id;
assert.equal((await request(`/api/staff/orders/${id}`,'PATCH',{status:'delivered'},auth)).status,409);
assert.equal((await request(`/api/staff/orders/${id}`,'PATCH',{status:'cancelled',reason:'Smoke test cleanup'},auth)).status,200);
assert.equal((await request(`/api/staff/orders/${id}`,'PATCH',{status:'cancelled',reason:'Again'},auth)).status,409);
assert.equal((await request('/api/bootstrap')).data.products.find(x=>x.id===product.id).stock,before);
console.log('Competing stock updates');
assert.equal((await request('/api/staff/inventory','PATCH',{id:product.id,stock:1,available:true},auth)).status,200);
const bids=await Promise.all([0,1].map(()=>request('/api/orders','POST',{...payload,idempotencyKey:randomUUID()})));
assert.deepEqual(bids.map(x=>x.status).sort(),[201,409]);
const winner=bids.find(x=>x.status===201).data.order;
const staffOrders=(await request('/api/staff/orders','GET',undefined,auth)).data.orders;
const winnerId=staffOrders.find(x=>x.reference===winner.reference).id;
assert.equal((await request('/api/bootstrap')).data.products.find(x=>x.id===product.id).stock,0);
assert.equal((await request(`/api/staff/orders/${winnerId}`,'PATCH',{status:'cancelled',reason:'Fixture cleanup'},auth)).status,200);
assert.equal((await request(`/api/staff/orders/${winnerId}`,'PATCH',{status:'cancelled',reason:'Again'},auth)).status,409);
assert.equal((await request('/api/bootstrap')).data.products.find(x=>x.id===product.id).stock,1);
assert.equal((await request('/api/staff/inventory','PATCH',{id:product.id,stock:before,available:true},auth)).status,200);
console.log('Fulfillment and logout');
const fulfill=(await request('/api/orders','POST',{...payload,idempotencyKey:randomUUID()})).data.order;
const fulfillmentId=(await request('/api/staff/orders','GET',undefined,auth)).data.orders.find(x=>x.reference===fulfill.reference).id;
for(const status of ['accepted','packing','out_for_delivery','delivered']) assert.equal((await request(`/api/staff/orders/${fulfillmentId}`,'PATCH',{status},auth)).status,200);
assert.equal((await request('/api/track/'+fulfill.trackingToken)).data.order.status,'delivered');
assert.equal((await request('/api/staff/inventory','PATCH',{id:product.id,stock:before,available:true},auth)).status,200);
assert.equal((await request('/api/staff/logout','POST',undefined,{...auth,Origin:'https://elsewhere.example'})).status,403);
assert.equal((await request('/api/staff/orders','GET',undefined,auth)).status,200);
assert.equal((await request('/api/staff/logout','POST',undefined,auth)).status,200);
assert.equal((await request('/api/staff/orders','GET',undefined,auth)).status,401);
console.log('Login attempt limit');
for(let i=0;i<10;i++) assert.equal((await request('/api/staff/login','POST',{password:'incorrect-'+i})).status,401);
assert.equal((await request('/api/staff/login','POST',{password:'incorrect-again'})).status,429);
console.log('All API smoke checks passed.');
