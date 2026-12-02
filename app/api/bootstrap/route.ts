import { NextResponse } from 'next/server';
import { campus, directory, isOpen, nextWindow, windows } from '@/lib/config';
import { listProducts } from '@/lib/db';
export const runtime='nodejs';
export function GET() { return NextResponse.json({campus:{campusName:campus.campusName,shortName:campus.shortName,delivery:campus.delivery,hours:campus.hours},directory,products:listProducts(),isOpen:isOpen(),nextWindow:nextWindow(),windows:windows()}); }
