import { NextResponse } from 'next/server';
import { checkPassword, cookieName, newSession, sessionMaxAge } from '@/lib/auth';
import { clearLoginFailures, loginIsLimited, recordLoginFailure } from '@/lib/db';
import { isSameOriginJson, readJson } from '@/lib/request';
export const runtime='nodejs';
export async function POST(request:Request) {
 if(!isSameOriginJson(request)) return NextResponse.json({error:'Forbidden'},{status:403});
 if(loginIsLimited()) return NextResponse.json({error:'Too many attempts. Try again later.'},{status:429,headers:{'Retry-After':'900'}});
 let body:Record<string,unknown>;
 try { body=await readJson(request,1024); } catch(e) { return NextResponse.json({error:'Invalid request'},{status:e instanceof Error&&e.message==='TOO_LARGE'?413:400}); }
 if(typeof body.password!=='string'||body.password.length>256||!checkPassword(body.password)) {
  recordLoginFailure(); return NextResponse.json({error:'Incorrect password'},{status:401});
 }
 clearLoginFailures();
 const response=NextResponse.json({ok:true});
 response.cookies.set(cookieName,newSession(),{httpOnly:true,sameSite:'strict',secure:process.env.NODE_ENV==='production',path:'/',maxAge:sessionMaxAge});
 return response;
}
