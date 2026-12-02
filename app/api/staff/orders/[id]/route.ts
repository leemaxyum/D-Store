import { NextResponse } from 'next/server';
import { isStaff } from '@/lib/auth';
import { updateOrder } from '@/lib/db';
import type { OrderStatus } from '@/lib/types';
import { isSameOriginJson, readJson } from '@/lib/request';
export const runtime='nodejs';
export async function PATCH(request:Request,context:{params:Promise<{id:string}>}) {
 if(!await isStaff()) return NextResponse.json({error:'Unauthorized'},{status:401});
 if(!isSameOriginJson(request)) return NextResponse.json({error:'Forbidden'},{status:403});
 const {id}=await context.params;
 let body:Record<string,unknown>;
 try { body=await readJson(request,2048); } catch(e) { return NextResponse.json({error:'Invalid request'},{status:e instanceof Error&&e.message==='TOO_LARGE'?413:400}); }
 const status=body.status as OrderStatus;
 if(!/^[1-9]\d{0,9}$/.test(id)||typeof status!=='string'||!['accepted','packing','out_for_delivery','delivered','cancelled'].includes(status)||typeof body.reason!=='undefined'&&(typeof body.reason!=='string'||body.reason.length>160)) return NextResponse.json({error:'Invalid status'},{status:400});
 const result=updateOrder(Number(id),status,typeof body.reason==='string'?body.reason:'');
 if(result.error) return NextResponse.json(result,{status:409});
 return NextResponse.json(result);
}
