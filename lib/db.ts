import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { createHash, randomBytes } from 'node:crypto';
import productsSeed from '../products.json';
import type { Order, OrderItem, OrderStatus, Product } from './types';

const dbFile=process.env.DATABASE_PATH || path.join(process.cwd(),'data','dstore.sqlite');
mkdirSync(path.dirname(dbFile),{recursive:true});
const db=new DatabaseSync(dbFile);
db.exec('PRAGMA busy_timeout = 10000; PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
db.exec(`CREATE TABLE IF NOT EXISTS products (id TEXT PRIMARY KEY, name TEXT NOT NULL, category TEXT NOT NULL, size TEXT NOT NULL, stock INTEGER NOT NULL, price_paise INTEGER NOT NULL, available INTEGER NOT NULL DEFAULT 1, color TEXT NOT NULL, emoji TEXT NOT NULL, description TEXT NOT NULL, image TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS orders (id INTEGER PRIMARY KEY AUTOINCREMENT, reference TEXT UNIQUE, tracking_token TEXT UNIQUE NOT NULL, idempotency_key TEXT UNIQUE NOT NULL, status TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, student_name TEXT NOT NULL, mobile TEXT NOT NULL, block_id TEXT NOT NULL, room_id TEXT NOT NULL, destination TEXT NOT NULL, handoff_note TEXT NOT NULL, delivery_window TEXT NOT NULL, subtotal_paise INTEGER NOT NULL, fee_paise INTEGER NOT NULL, total_paise INTEGER NOT NULL, cancel_reason TEXT);
CREATE TABLE IF NOT EXISTS order_items (order_id INTEGER NOT NULL REFERENCES orders(id), product_id TEXT NOT NULL, name TEXT NOT NULL, size TEXT NOT NULL, price_paise INTEGER NOT NULL, quantity INTEGER NOT NULL);`);
db.exec('CREATE TABLE IF NOT EXISTS staff_sessions (token_hash TEXT PRIMARY KEY, expires_at INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS staff_login_failures (id INTEGER PRIMARY KEY AUTOINCREMENT, attempted_at INTEGER NOT NULL);');
if(!(db.prepare('PRAGMA table_info(products)').all() as {name:string}[]).some(x=>x.name==='image')) db.exec("ALTER TABLE products ADD COLUMN image TEXT NOT NULL DEFAULT ''");
const syncImage=db.prepare('UPDATE products SET image=? WHERE id=? AND image<>?');
for(const p of productsSeed) syncImage.run(p.image,p.id,p.image);
if((db.prepare('SELECT COUNT(*) AS n FROM products').get() as {n:number}).n===0) {
  const insert=db.prepare('INSERT INTO products (id,name,category,size,price_paise,stock,available,color,emoji,description,image) VALUES (?,?,?,?,?,?,?,?,?,?,?)');
  db.exec('BEGIN');
  try { for(const p of productsSeed) insert.run(p.id,p.name,p.category,p.size,p.pricePaise,p.stock,1,p.color,p.emoji,p.description,p.image); db.exec('COMMIT'); }
  catch(e) { db.exec('ROLLBACK'); throw e; }
}

export function listProducts():Product[] { return (db.prepare('SELECT * FROM products ORDER BY rowid').all() as Record<string,unknown>[]).map(row=>({id:String(row.id),name:String(row.name),category:String(row.category),size:String(row.size),pricePaise:Number(row.price_paise),stock:Number(row.stock),available:!!row.available,color:String(row.color),emoji:String(row.emoji),image:String(row.image),description:String(row.description)})); }
function mapOrder(row:Record<string,unknown>):Order {
 const items=(db.prepare('SELECT product_id AS productId, name, size, price_paise AS pricePaise, quantity FROM order_items WHERE order_id=?').all(Number(row.id)) as unknown as OrderItem[]);
 return {id:Number(row.id),reference:String(row.reference),trackingToken:String(row.tracking_token),status:row.status as OrderStatus,createdAt:String(row.created_at),updatedAt:String(row.updated_at),studentName:String(row.student_name),mobile:String(row.mobile),blockId:String(row.block_id),roomId:String(row.room_id),destination:String(row.destination),handoffNote:String(row.handoff_note),deliveryWindow:String(row.delivery_window),subtotalPaise:Number(row.subtotal_paise),feePaise:Number(row.fee_paise),totalPaise:Number(row.total_paise),cancelReason:row.cancel_reason as string|null,items};
}
export function getOrderByToken(token:string) { const r=db.prepare('SELECT * FROM orders WHERE tracking_token=?').get(token) as Record<string,unknown>|undefined; return r?mapOrder(r):null; }
export function getOrderByKey(key:string) { const r=db.prepare('SELECT * FROM orders WHERE idempotency_key=?').get(key) as Record<string,unknown>|undefined; return r?mapOrder(r):null; }
export function listOrders() { return (db.prepare('SELECT * FROM orders ORDER BY id DESC').all() as Record<string,unknown>[]).map(mapOrder); }
export function publicOrder(order:Order) { return {reference:order.reference,status:order.status,createdAt:order.createdAt,updatedAt:order.updatedAt,destination:order.destination,deliveryWindow:order.deliveryWindow,subtotalPaise:order.subtotalPaise,feePaise:order.feePaise,totalPaise:order.totalPaise,cancelReason:order.cancelReason,items:order.items}; }
const hashToken=(token:string)=>createHash('sha256').update(token).digest('hex');
export function createStaffSession(maxAgeSeconds:number) {
 const token=randomBytes(32).toString('base64url');
 db.prepare('INSERT INTO staff_sessions VALUES (?,?)').run(hashToken(token),Date.now()+maxAgeSeconds*1000);
 return token;
}
export function isValidStaffSession(token:string) {
 if(!/^[A-Za-z0-9_-]{43}$/.test(token)) return false;
 return !!db.prepare('SELECT 1 FROM staff_sessions WHERE token_hash=? AND expires_at>?').get(hashToken(token),Date.now());
}
export function revokeStaffSession(token:string) { if(/^[A-Za-z0-9_-]{43}$/.test(token)) db.prepare('DELETE FROM staff_sessions WHERE token_hash=?').run(hashToken(token)); }
export function loginIsLimited() { return (db.prepare('SELECT COUNT(*) AS n FROM staff_login_failures WHERE attempted_at>?').get(Date.now()-15*60*1000) as {n:number}).n>=10; }
export function recordLoginFailure() { db.prepare('DELETE FROM staff_login_failures WHERE attempted_at<?').run(Date.now()-15*60*1000); db.prepare('INSERT INTO staff_login_failures (attempted_at) VALUES (?)').run(Date.now()); }
export function clearLoginFailures() { db.prepare('DELETE FROM staff_login_failures').run(); }
export function createOrder(input:{key:string; name:string; mobile:string; blockId:string; roomId:string; destination:string; note:string; window:string; cart:{id:string;quantity:number;pricePaise:number}[]; feePaise:number; freeAbovePaise:number}) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const existing=getOrderByKey(input.key); if(existing) { db.exec('COMMIT'); return {order:existing,changes:null}; }
    const changes:string[]=[]; const items:OrderItem[]=[];
    for(const line of input.cart) {
      const p=db.prepare('SELECT * FROM products WHERE id=?').get(line.id) as Record<string,unknown>|undefined;
      if(!p) { changes.push(`${line.id} is no longer available`); continue; }
      if(!p.available || Number(p.stock)<line.quantity) changes.push(`${p.name}: only ${p.available?p.stock:0} available`);
      if(Number(p.price_paise)!==line.pricePaise) changes.push(`${p.name}: price is now ₹${(Number(p.price_paise)/100).toFixed(2)}`);
      items.push({productId:line.id,name:String(p.name),size:String(p.size),pricePaise:Number(p.price_paise),quantity:line.quantity});
    }
    if(changes.length) { db.exec('ROLLBACK'); return {order:null,changes}; }
    const subtotal=items.reduce((sum,x)=>sum+x.pricePaise*x.quantity,0);
    const fee=subtotal>=input.freeAbovePaise?0:input.feePaise;
    const now=new Date().toISOString(); const token=randomBytes(24).toString('base64url');
    const result=db.prepare(`INSERT INTO orders (reference,tracking_token,idempotency_key,status,created_at,updated_at,student_name,mobile,block_id,room_id,destination,handoff_note,delivery_window,subtotal_paise,fee_paise,total_paise) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run('',token,input.key,'placed',now,now,input.name,input.mobile,input.blockId,input.roomId,input.destination,input.note,input.window,subtotal,fee,subtotal+fee);
    const id=Number(result.lastInsertRowid); const reference=`DS-${String(id).padStart(5,'0')}`;
    db.prepare('UPDATE orders SET reference=? WHERE id=?').run(reference,id);
    const addItem=db.prepare('INSERT INTO order_items VALUES (?,?,?,?,?,?)');
    for(const item of items) {
      const updated=db.prepare('UPDATE products SET stock=stock-? WHERE id=? AND available=1 AND stock>=?').run(item.quantity,item.productId,item.quantity);
      if(updated.changes!==1) throw new Error('STOCK_CHANGED');
      addItem.run(id,item.productId,item.name,item.size,item.pricePaise,item.quantity);
    }
    db.exec('COMMIT'); return {order:getOrderByToken(token),changes:null};
  } catch(e) { db.exec('ROLLBACK'); throw e; }
}
export function updateOrder(id:number,status:OrderStatus,reason='') {
 db.exec('BEGIN IMMEDIATE');
 try {
  const row=db.prepare('SELECT * FROM orders WHERE id=?').get(id) as Record<string,unknown>|undefined;
  if(!row) { db.exec('ROLLBACK'); return {error:'Order not found'}; }
  const from=String(row.status);
  const allowed:Record<string,string[]>={placed:['accepted','cancelled'],accepted:['packing','cancelled'],packing:['out_for_delivery','cancelled'],out_for_delivery:['delivered']};
  if(!allowed[from]?.includes(status)) { db.exec('ROLLBACK'); return {error:`Cannot move ${from} to ${status}`}; }
  if(status==='cancelled' && !reason.trim()) { db.exec('ROLLBACK'); return {error:'A cancellation reason is required'}; }
  if(status==='cancelled') {
    const lines=db.prepare('SELECT product_id, quantity FROM order_items WHERE order_id=?').all(id) as {product_id:string;quantity:number}[];
    for(const line of lines) db.prepare('UPDATE products SET stock=stock+? WHERE id=?').run(line.quantity,line.product_id);
  }
  db.prepare('UPDATE orders SET status=?, cancel_reason=?, updated_at=? WHERE id=?').run(status,status==='cancelled'?reason.trim():null,new Date().toISOString(),id);
  db.exec('COMMIT'); return {order:getOrderByToken(String(row.tracking_token))};
 } catch(e) { db.exec('ROLLBACK'); throw e; }
}
export function updateInventory(id:string,stock:number,available:boolean) {
 const result=db.prepare('UPDATE products SET stock=?, available=? WHERE id=?').run(stock,available?1:0,id);
 return result.changes===1;
}
