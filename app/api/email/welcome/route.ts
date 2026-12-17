import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth-server';
import { sendTransactionalEmail } from '@/lib/email';

export async function POST() {
  const user = await getSessionUser();
  if (!user || !user.email) {
    return NextResponse.json({ skipped: true });
  }
  await sendTransactionalEmail({
    to: user.email,
    kind: 'welcome',
    name: user.displayName,
  });
  return NextResponse.json({ ok: true });
}
