import { NextResponse } from 'next/server';
import { getCachedPlans } from '@/lib/data-cache';

export async function GET() {
  const plans = await getCachedPlans();
  return NextResponse.json({ plans });
}
