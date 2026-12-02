export function isSameOriginJson(request:Request) {
 const origin=request.headers.get('origin');
 return origin===new URL(request.url).origin &&
   request.headers.get('content-type')?.split(';',1)[0].trim().toLowerCase()==='application/json';
}

export function isSameOrigin(request:Request) {
 return request.headers.get('origin')===new URL(request.url).origin;
}

export async function readJson(request:Request,maxBytes:number):Promise<Record<string,unknown>> {
 if(Number(request.headers.get('content-length'))>maxBytes) throw new Error('TOO_LARGE');
 const reader=request.body?.getReader();
 if(!reader) throw new Error('INVALID_JSON');
 const chunks:Uint8Array[]=[]; let size=0;
 try {
  while(true) {
   const {done,value}=await reader.read(); if(done) break;
   size+=value.byteLength; if(size>maxBytes) throw new Error('TOO_LARGE');
   chunks.push(value);
  }
 } catch(e) { await reader.cancel().catch(()=>{}); throw e; }
 const value=JSON.parse(Buffer.concat(chunks).toString('utf8'));
 if(!value||typeof value!=='object'||Array.isArray(value)) throw new Error('INVALID_JSON');
 return value;
}
