import { NextResponse } from 'next/server';
import { cookieName, endSession } from '@/lib/auth';
import { isSameOrigin } from '@/lib/request';
export const runtime='nodejs';
export async function POST(request:Request) {
 if(!isSameOrigin(request)) return NextResponse.json({error:'Forbidden'},{status:403});
 await endSession();
 const response=NextResponse.json({ok:true}); response.cookies.delete(cookieName); return response;
}
