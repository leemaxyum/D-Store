import { NextResponse } from 'next/server';
import { isStaff } from '@/lib/auth';
import { listProducts, updateInventory } from '@/lib/db';
import { isSameOriginJson, readJson } from '@/lib/request';
export const runtime='nodejs';
export async function GET() { if(!await isStaff()) return NextResponse.json({error:'Unauthorized'},{status:401}); return NextResponse.json({products:listProducts()}); }
export async function PATCH(request:Request) {
 if(!await isStaff()) return NextResponse.json({error:'Unauthorized'},{status:401});
 if(!isSameOriginJson(request)) return NextResponse.json({error:'Forbidden'},{status:403});
 let body:Record<string,unknown>;
 try { body=await readJson(request,2048); } catch(e) { return NextResponse.json({error:'Invalid request'},{status:e instanceof Error&&e.message==='TOO_LARGE'?413:400}); }
 const stock=body.stock;
 if(typeof body.id!=='string'||body.id.length>80||typeof stock!=='number'||!Number.isInteger(stock)||stock<0||stock>10000||typeof body.available!=='boolean') return NextResponse.json({error:'Invalid inventory update'},{status:400});
 if(!updateInventory(body.id,stock,body.available)) return NextResponse.json({error:'Product not found'},{status:404});
 return NextResponse.json({products:listProducts()});
}
