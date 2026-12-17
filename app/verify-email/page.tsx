'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { sendEmailVerification } from 'firebase/auth';
import AuthShell from '@/components/auth/AuthShell';
import { Button } from '@/components/ui/button';
import { firebaseAuth } from '@/lib/firebase-client';

function VerifyContent() {
  const searchParams = useSearchParams();
  const nextUrl = searchParams.get('next') || '/dashboard';
  const [resent, setResent] = useState(false);

  async function handleResend() {
    const user = firebaseAuth().currentUser;
    if (user) {
      await sendEmailVerification(user).catch(() => undefined);
      setResent(true);
    }
  }

  return (
    <div className="space-y-5 rounded-2xl border border-border bg-card p-6 text-sm">
      <p className="text-muted-foreground">
        We sent a verification link to your email address. Verify your email to keep your account
        secure and receive GST invoices.
      </p>
      <div className="flex flex-col gap-2">
        <Button asChild className="w-full">
          <Link href={nextUrl.startsWith('/') ? nextUrl : '/dashboard'}>
            Continue to Cutline
          </Link>
        </Button>
        <Button type="button" variant="outline" className="w-full" onClick={handleResend}>
          {resent ? 'Verification email resent' : 'Resend verification email'}
        </Button>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <AuthShell
      title="Verify your email"
      subtitle="One quick click in your inbox confirms your account."
    >
      <Suspense fallback={<div className="text-sm text-muted-foreground">Loading…</div>}>
        <VerifyContent />
      </Suspense>
    </AuthShell>
  );
}
