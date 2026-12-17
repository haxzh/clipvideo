'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { sendPasswordResetEmail } from 'firebase/auth';
import { Download, KeyRound, Save, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/components/ui/toast';
import { firebaseAuth } from '@/lib/firebase-client';

interface SettingsClientProps {
  email: string;
  initialName: string;
  initialGstin: string;
}

export default function SettingsClient({
  email,
  initialName,
  initialGstin,
}: SettingsClientProps) {
  const { toast } = useToast();
  const router = useRouter();
  const [displayName, setDisplayName] = useState(initialName);
  const [gstin, setGstin] = useState(initialGstin);
  const [saving, setSaving] = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/user/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ displayName, gstin }),
      });
      if (!res.ok) throw new Error();
      toast({ title: 'Profile updated', variant: 'success' });
      router.refresh();
    } catch {
      toast({ title: 'Could not save settings', variant: 'error' });
    } finally {
      setSaving(false);
    }
  }

  async function handlePasswordReset() {
    try {
      await sendPasswordResetEmail(firebaseAuth(), email);
      toast({
        title: 'Password reset email sent',
        description: `Check ${email} for the reset link.`,
        variant: 'success',
      });
    } catch {
      toast({ title: 'Could not send reset email', variant: 'error' });
    }
  }

  async function handleExportData() {
    const res = await fetch('/api/user/settings');
    if (!res.ok) return;
    const data = await res.json();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'cutline-account-export.json';
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleDeleteAccount() {
    if (!confirm('Permanently delete your Cutline account and cancel any data? This cannot be undone.')) {
      return;
    }
    const res = await fetch('/api/user/settings', { method: 'DELETE' });
    if (res.ok) {
      router.push('/');
      router.refresh();
    }
  }

  return (
    <div className="space-y-8">
      <form onSubmit={handleSave} className="space-y-4 rounded-2xl border border-border bg-card p-6">
        <h2 className="font-display text-xl font-bold">Profile</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="displayName">Full name</Label>
            <Input
              id="displayName"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input id="email" value={email} disabled />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="gstin">GSTIN (optional, for tax invoices)</Label>
            <Input
              id="gstin"
              placeholder="22AAAAA0000A1Z5"
              value={gstin}
              onChange={(e) => setGstin(e.target.value.toUpperCase())}
            />
          </div>
        </div>
        <Button type="submit" disabled={saving}>
          <Save className="h-4 w-4" /> {saving ? 'Saving…' : 'Save changes'}
        </Button>
      </form>

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card p-6">
        <div>
          <h3 className="font-display text-lg font-bold">Password & Security</h3>
          <p className="text-sm text-muted-foreground">Send a password reset link to {email}.</p>
        </div>
        <Button variant="outline" onClick={handlePasswordReset}>
          <KeyRound className="h-4 w-4" /> Send password reset
        </Button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card p-6">
        <div>
          <h3 className="font-display text-lg font-bold">Export Your Data</h3>
          <p className="text-sm text-muted-foreground">Download a JSON copy of your profile, subscription, and payment history.</p>
        </div>
        <Button variant="outline" onClick={handleExportData}>
          <Download className="h-4 w-4" /> Export JSON
        </Button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-destructive/40 bg-destructive/5 p-6">
        <div>
          <h3 className="font-display text-lg font-bold text-destructive">Delete Account</h3>
          <p className="text-sm text-muted-foreground">Permanently remove your Cutline account.</p>
        </div>
        <Button variant="destructive" onClick={handleDeleteAccount}>
          <Trash2 className="h-4 w-4" /> Delete account
        </Button>
      </div>
    </div>
  );
}
