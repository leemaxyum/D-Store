import { NextResponse } from 'next/server';
import { isStaff } from '@/lib/auth';
import { listOrders } from '@/lib/db';
export const runtime='nodejs';
export async function GET() { if(!await isStaff()) return NextResponse.json({error:'Unauthorized'},{status:401}); return NextResponse.json({orders:listOrders()}); }
