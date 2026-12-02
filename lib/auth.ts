import 'server-only';
import { timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { createStaffSession, isValidStaffSession, revokeStaffSession } from './db';
const cookieName='dstore_staff';
const demoPassword='demo-staff-123';
const password=process.env.STAFF_PASSWORD || (process.env.NODE_ENV==='production'?'':demoPassword);
const credentialsReady=!!password && (process.env.NODE_ENV!=='production'||!['demo-staff-123','replace-with-a-unique-password'].includes(password));
export const sessionMaxAge=8*60*60;
export function checkPassword(input:string) {
 if(!credentialsReady) return false;
 const a=Buffer.from(input),b=Buffer.from(password);
 return a.length===b.length && timingSafeEqual(a,b);
}
export function newSession() { if(!credentialsReady) throw new Error('Staff credentials are not configured'); return createStaffSession(sessionMaxAge); }
export async function isStaff() {
 if(!credentialsReady) return false;
 const value=(await cookies()).get(cookieName)?.value; if(!value) return false;
 return isValidStaffSession(value);
}
export async function endSession() { const value=(await cookies()).get(cookieName)?.value; if(value) revokeStaffSession(value); }
export { cookieName };
