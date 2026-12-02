import { NextResponse } from 'next/server';
import { getOrderByToken, publicOrder } from '@/lib/db';
export const runtime='nodejs';
export async function GET(_request:Request,context:{params:Promise<{token:string}>}) {
 const {token}=await context.params;
 const order=getOrderByToken(token);
 if(!order) return NextResponse.json({error:'Order not found'},{status:404});
 return NextResponse.json({order:publicOrder(order)});
}
