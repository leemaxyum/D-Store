import { NextRequest, NextResponse } from 'next/server';
import { campus, findRoom, windowLabel } from '@/lib/config';
import { createOrder, getOrderByKey, publicOrder } from '@/lib/db';
import { isSameOriginJson, readJson } from '@/lib/request';
export const runtime='nodejs';
export async function POST(request:NextRequest) {
 if(!isSameOriginJson(request)) return NextResponse.json({error:'Forbidden'},{status:403});
 let body:Record<string,unknown>;
 try { body=await readJson(request,16*1024); } catch(e) { return NextResponse.json({error:'Invalid request'},{status:e instanceof Error&&e.message==='TOO_LARGE'?413:400}); }
 const name=typeof body.name==='string'?body.name.trim():'', mobile=typeof body.mobile==='string'?body.mobile.trim():'',note=typeof body.note==='string'?body.note.trim():'';
 const blockId=typeof body.blockId==='string'?body.blockId:'',floorId=typeof body.floorId==='string'?body.floorId:'',roomId=typeof body.roomId==='string'?body.roomId:'',windowId=typeof body.windowId==='string'?body.windowId:'',key=typeof body.idempotencyKey==='string'?body.idempotencyKey:'';
 const validKey=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(key);
 if(validKey) { const existing=getOrderByKey(key); if(existing) return NextResponse.json({order:{...publicOrder(existing),trackingToken:existing.trackingToken}},{status:200}); }
 const errors:Record<string,string>={};
 if(name.length<2||name.length>80) errors.name='Enter your name (2–80 characters).';
 if(!/^[6-9]\d{9}$/.test(mobile)) errors.mobile='Enter a valid 10-digit Indian mobile number.';
 const room=findRoom(blockId,floorId,roomId); if(!room) errors.destination='Choose an active classroom from the campus directory.';
 const deliveryWindow=windowLabel(windowId); if(!deliveryWindow) errors.window='This delivery window is unavailable. Choose an available time.';
 if(note.length>160) errors.note='Keep the handoff note under 160 characters.';
 if(!validKey) errors.order='Please refresh checkout and try again.';
 const cart=Array.isArray(body.cart)?body.cart:[];
 if(cart.length<1||cart.length>40) errors.cart='Add products to your cart.';
 const lines=cart.map(x=>{const line=x&&typeof x==='object'&&!Array.isArray(x)?x as Record<string,unknown>:{};return {id:line.id,quantity:line.quantity,pricePaise:line.pricePaise};});
 if(lines.some(x=>typeof x.id!=='string'||x.id.length<1||x.id.length>80||typeof x.quantity!=='number'||!Number.isInteger(x.quantity)||x.quantity<1||x.quantity>20||typeof x.pricePaise!=='number'||!Number.isSafeInteger(x.pricePaise)||x.pricePaise<0)||new Set(lines.map(x=>x.id)).size!==lines.length) errors.cart='Review the cart quantities.';
 if(Object.keys(errors).length) return NextResponse.json({errors},{status:400});
 try {
  const result=createOrder({key,name,mobile,blockId,roomId,destination:room!.label,note,window:deliveryWindow!,cart:lines as {id:string;quantity:number;pricePaise:number}[],feePaise:campus.delivery.feePaise,freeAbovePaise:campus.delivery.freeAbovePaise});
  if(result.changes) return NextResponse.json({error:'Your cart changed. Review it before placing an order.',changes:result.changes},{status:409});
  return NextResponse.json({order:{...publicOrder(result.order!),trackingToken:result.order!.trackingToken}}, {status:201});
 } catch { return NextResponse.json({error:'Could not place the order. Please try again.'},{status:500}); }
}
