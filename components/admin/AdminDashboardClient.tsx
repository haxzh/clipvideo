'use client';

import { useMemo, useState } from 'react';
import {
  BarChart3,
  Tag,
  Users,
  CreditCard,
  TicketPercent,
  Settings,
  ClipboardList,
  Download,
  RefreshCw,
  Shield,
  Ban,
  CheckCircle2,
  Plus,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input, Textarea } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useToast } from '@/components/ui/toast';
import { formatCurrency, formatDate } from '@/lib/utils';
import type {
  AuditLogRecord,
  CouponRecord,
  PaymentRecord,
  PlanRecord,
  SiteSettings,
  UserProfile,
} from '@/lib/types';

interface AdminDashboardClientProps {
  initialPlans: PlanRecord[];
  initialUsers: UserProfile[];
  initialPayments: PaymentRecord[];
  initialCoupons: CouponRecord[];
  initialLogs: AuditLogRecord[];
  initialSettings: SiteSettings;
}

type Section = 'overview' | 'plans' | 'users' | 'payments' | 'coupons' | 'settings' | 'audit';

export default function AdminDashboardClient({
  initialPlans,
  initialUsers,
  initialPayments,
  initialCoupons,
  initialLogs,
  initialSettings,
}: AdminDashboardClientProps) {
  const { toast } = useToast();
  const [section, setSection] = useState<Section>('overview');
  const [plans, setPlans] = useState<PlanRecord[]>(initialPlans);
  const [users, setUsers] = useState<UserProfile[]>(initialUsers);
  const [payments, setPayments] = useState<PaymentRecord[]>(initialPayments);
  const [coupons, setCoupons] = useState<CouponRecord[]>(initialCoupons);
  const [logs] = useState<AuditLogRecord[]>(initialLogs);
  const [settings, setSettings] = useState<SiteSettings>(initialSettings);

  // Plan editor state
  const [editingPlan, setEditingPlan] = useState<PlanRecord | null>(null);
  const [confirmPriceModal, setConfirmPriceModal] = useState<{
    before: PlanRecord;
    after: PlanRecord;
  } | null>(null);
  const [savingPlan, setSavingPlan] = useState(false);

  // User search
  const [userQuery, setUserQuery] = useState('');

  // Coupon form
  const [couponCode, setCouponCode] = useState('');
  const [couponType, setCouponType] = useState<'percent' | 'flat'>('percent');
  const [couponValue, setCouponValue] = useState('20');
  const [couponMaxUses, setCouponMaxUses] = useState('100');

  // KPIs
  const metrics = useMemo(() => {
    const activeSubs = users.filter((u) => u.planId && u.planId !== 'free').length;
    const mrr = users.reduce((sum, u) => {
      const p = plans.find((pl) => pl.id === u.planId);
      return sum + (p?.monthlyPrice || 0);
    }, 0);
    const arr = mrr * 12;
    const capturedTotal = payments
      .filter((p) => p.status === 'captured')
      .reduce((s, p) => s + (p.amount || 0), 0);
    const conversion = users.length ? ((activeSubs / users.length) * 100).toFixed(1) : '0.0';
    return { totalUsers: users.length, activeSubs, mrr, arr, capturedTotal, conversion };
  }, [users, plans, payments]);

  const chartData = useMemo(() => {
    const byDay = new Map<string, number>();
    for (const p of payments) {
      if (p.status !== 'captured') continue;
      const day = p.createdAt.slice(0, 10);
      byDay.set(day, (byDay.get(day) || 0) + p.amount);
    }
    const entries = Array.from(byDay.entries())
      .sort(([a], [b]) => (a > b ? 1 : -1))
      .slice(-14)
      .map(([date, revenue]) => ({ date: date.slice(5), revenue }));
    return entries.length
      ? entries
      : [
          { date: 'Day 1', revenue: 0 },
          { date: 'Today', revenue: metrics.capturedTotal },
        ];
  }, [payments, metrics.capturedTotal]);

  const filteredUsers = useMemo(() => {
    const q = userQuery.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.email.toLowerCase().includes(q) ||
        (u.displayName || '').toLowerCase().includes(q) ||
        u.planId.toLowerCase().includes(q)
    );
  }, [users, userQuery]);

  function startEditPlan(p: PlanRecord) {
    setEditingPlan(JSON.parse(JSON.stringify(p)));
  }

  function requestSavePlan(e: React.FormEvent) {
    e.preventDefault();
    if (!editingPlan) return;
    const orig = plans.find((p) => p.id === editingPlan.id) ?? editingPlan;
    if (
      orig.monthlyPrice !== editingPlan.monthlyPrice ||
      orig.yearlyPrice !== editingPlan.yearlyPrice
    ) {
      setConfirmPriceModal({ before: orig, after: editingPlan });
    } else {
      commitPlanSave(editingPlan);
    }
  }

  async function commitPlanSave(planToSave: PlanRecord) {
    setSavingPlan(true);
    try {
      const res = await fetch('/api/admin/plans', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(planToSave),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save plan');

      setPlans((prev) => {
        const idx = prev.findIndex((p) => p.id === planToSave.id);
        if (idx === -1) return [...prev, data.plan];
        const copy = [...prev];
        copy[idx] = data.plan;
        return copy;
      });
      setEditingPlan(null);
      setConfirmPriceModal(null);
      toast({
        title: 'Plan saved & pricing cache revalidated',
        description: data.razorpaySynced
          ? 'Synced new immutable Razorpay plan ID.'
          : 'Updated in Firestore and live on /pricing.',
        variant: 'success',
      });
    } catch (err) {
      toast({
        title: 'Error saving plan',
        description: err instanceof Error ? err.message : 'Unknown error',
        variant: 'error',
      });
    } finally {
      setSavingPlan(false);
    }
  }

  async function updateUser(
    uid: string,
    action: 'set_plan' | 'ban' | 'unban' | 'promote_admin' | 'demote_user',
    planId?: string
  ) {
    const res = await fetch('/api/admin/users', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uid, action, planId }),
    });
    if (!res.ok) {
      toast({ title: 'User update failed', variant: 'error' });
      return;
    }
    setUsers((prev) =>
      prev.map((u) => {
        if (u.uid !== uid) return u;
        if (action === 'set_plan' && planId) return { ...u, planId };
        if (action === 'ban') return { ...u, banned: true };
        if (action === 'unban') return { ...u, banned: false };
        if (action === 'promote_admin') return { ...u, role: 'admin' };
        if (action === 'demote_user') return { ...u, role: 'user' };
        return u;
      })
    );
    toast({ title: 'User updated', variant: 'success' });
  }

  async function refundPayment(paymentId: string) {
    if (!confirm('Issue full refund via Razorpay?')) return;
    const res = await fetch('/api/admin/payments/refund', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paymentId }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast({ title: 'Refund failed', description: data.error, variant: 'error' });
      return;
    }
    setPayments((prev) =>
      prev.map((p) => (p.id === paymentId ? { ...p, status: 'refunded' } : p))
    );
    toast({ title: 'Refund issued via Razorpay', variant: 'success' });
  }

  function exportPaymentsCsv() {
    const header = 'Date,Email,Plan,Amount,Currency,Method,Status,PaymentId\n';
    const rows = payments
      .map((p) =>
        [
          p.createdAt,
          p.email || '',
          p.planId,
          p.amount,
          p.currency,
          p.method || '',
          p.status,
          p.razorpayPaymentId,
        ].join(',')
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cutline-payments-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function createCoupon(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/admin/coupons', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code: couponCode.trim().toUpperCase(),
        type: couponType,
        value: Number(couponValue),
        maxUses: Number(couponMaxUses),
        active: true,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast({ title: 'Could not create coupon', description: data.error, variant: 'error' });
      return;
    }
    setCoupons((prev) => [data.coupon, ...prev.filter((c) => c.id !== data.coupon.id)]);
    setCouponCode('');
    toast({ title: `Coupon ${data.coupon.code} saved`, variant: 'success' });
  }

  async function saveSiteSettings(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/admin/content', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ siteSettings: settings }),
    });
    if (res.ok) {
      toast({ title: 'Site settings saved & cache revalidated', variant: 'success' });
    } else {
      toast({ title: 'Failed to save settings', variant: 'error' });
    }
  }

  const navItems: Array<{ id: Section; label: string; icon: typeof BarChart3 }> = [
    { id: 'overview', label: 'Overview', icon: BarChart3 },
    { id: 'plans', label: 'Pricing & Plans', icon: Tag },
    { id: 'users', label: 'Users', icon: Users },
    { id: 'payments', label: 'Payments', icon: CreditCard },
    { id: 'coupons', label: 'Coupons', icon: TicketPercent },
    { id: 'settings', label: 'Content & Settings', icon: Settings },
    { id: 'audit', label: 'Audit Log', icon: ClipboardList },
  ];

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      {/* Sidebar */}
      <aside className="space-y-1 lg:col-span-3">
        <div className="rounded-2xl border border-border bg-card p-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-colors ${
                  active
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:bg-secondary hover:text-foreground'
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </button>
            );
          })}
        </div>
      </aside>

      {/* Main Content */}
      <div className="space-y-6 lg:col-span-9">
        {section === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              {[
                ['Total Users', String(metrics.totalUsers)],
                ['Paid Subscribers', String(metrics.activeSubs)],
                ['Est. MRR', formatCurrency(metrics.mrr, 'INR')],
                ['Est. ARR', formatCurrency(metrics.arr, 'INR')],
                ['Captured Revenue', formatCurrency(metrics.capturedTotal, 'INR')],
                ['Conversion Rate', `${metrics.conversion}%`],
              ].map(([label, value]) => (
                <div key={label} className="rounded-2xl border border-border bg-card p-5">
                  <p className="text-xs font-semibold uppercase text-muted-foreground">{label}</p>
                  <p className="mt-2 font-display text-2xl font-extrabold">{value}</p>
                </div>
              ))}
            </div>

            <div className="rounded-2xl border border-border bg-card p-6">
              <h2 className="mb-4 font-display text-lg font-bold">Revenue Trend (INR)</h2>
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.15)" />
                    <XAxis dataKey="date" stroke="#94a3b8" fontSize={12} />
                    <YAxis stroke="#94a3b8" fontSize={12} />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="revenue"
                      stroke="#2dd4bf"
                      fill="rgba(45,212,191,0.2)"
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}

        {section === 'plans' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-2xl font-bold">Pricing & Plans</h2>
                <p className="text-xs text-muted-foreground">
                  Price edits create a new immutable Razorpay Plan and revalidate /pricing live.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {plans.map((p) => (
                <div key={p.id} className="flex flex-col justify-between rounded-2xl border border-border bg-card p-5">
                  <div>
                    <div className="flex items-center justify-between">
                      <h3 className="font-display text-lg font-bold">{p.name}</h3>
                      <Badge variant={p.visible ? 'success' : 'secondary'}>
                        {p.visible ? 'Visible' : 'Hidden'}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">{p.tagline}</p>
                    <p className="mt-4 font-display text-xl font-bold">
                      {formatCurrency(p.monthlyPrice, p.currency)}/mo ·{' '}
                      {formatCurrency(p.yearlyPrice, p.currency)}/yr
                    </p>
                  </div>
                  <Button className="mt-4 w-full" variant="outline" size="sm" onClick={() => startEditPlan(p)}>
                    Edit {p.name}
                  </Button>
                </div>
              ))}
            </div>

            {editingPlan && (
              <form onSubmit={requestSavePlan} className="space-y-4 rounded-2xl border border-primary/40 bg-card p-6">
                <h3 className="font-display text-xl font-bold">Editing: {editingPlan.name}</h3>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="space-y-1.5">
                    <Label>Plan Name</Label>
                    <Input
                      value={editingPlan.name}
                      onChange={(e) => setEditingPlan({ ...editingPlan, name: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Monthly Price ({editingPlan.currency})</Label>
                    <Input
                      type="number"
                      min={0}
                      value={editingPlan.monthlyPrice}
                      onChange={(e) =>
                        setEditingPlan({ ...editingPlan, monthlyPrice: Number(e.target.value) })
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Yearly Price ({editingPlan.currency})</Label>
                    <Input
                      type="number"
                      min={0}
                      value={editingPlan.yearlyPrice}
                      onChange={(e) =>
                        setEditingPlan({ ...editingPlan, yearlyPrice: Number(e.target.value) })
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Max File Size (MB)</Label>
                    <Input
                      type="number"
                      min={10}
                      value={Math.round(editingPlan.limits.maxFileSizeBytes / (1024 * 1024))}
                      onChange={(e) =>
                        setEditingPlan({
                          ...editingPlan,
                          limits: {
                            ...editingPlan.limits,
                            maxFileSizeBytes: Math.max(10, Number(e.target.value)) * 1024 * 1024,
                          },
                        })
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Daily Clip Limit</Label>
                    <Input
                      type="number"
                      min={1}
                      value={editingPlan.limits.dailyClipLimit}
                      onChange={(e) =>
                        setEditingPlan({
                          ...editingPlan,
                          limits: { ...editingPlan.limits, dailyClipLimit: Number(e.target.value) },
                        })
                      }
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Badge (optional)</Label>
                    <Input
                      value={editingPlan.badge || ''}
                      onChange={(e) =>
                        setEditingPlan({ ...editingPlan, badge: e.target.value || null })
                      }
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>Features (one per line)</Label>
                  <Textarea
                    value={editingPlan.features.join('\n')}
                    onChange={(e) =>
                      setEditingPlan({
                        ...editingPlan,
                        features: e.target.value.split('\n').filter(Boolean),
                      })
                    }
                  />
                </div>
                <div className="flex gap-2">
                  <Button type="submit" disabled={savingPlan}>
                    <RefreshCw className="h-4 w-4" /> Save & Sync
                  </Button>
                  <Button type="button" variant="ghost" onClick={() => setEditingPlan(null)}>
                    Cancel
                  </Button>
                </div>
              </form>
            )}
          </div>
        )}

        {section === 'users' && (
          <div className="space-y-4 rounded-2xl border border-border bg-card p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-xl font-bold">Users ({filteredUsers.length})</h2>
              <Input
                placeholder="Search email, name, or plan…"
                value={userQuery}
                onChange={(e) => setUserQuery(e.target.value)}
                className="max-w-xs"
              />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="py-3 pr-4">User</th>
                    <th className="py-3 pr-4">Plan</th>
                    <th className="py-3 pr-4">Role</th>
                    <th className="py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredUsers.map((u) => (
                    <tr key={u.uid}>
                      <td className="py-3 pr-4">
                        <p className="font-medium">{u.displayName || 'Creator'}</p>
                        <p className="text-xs text-muted-foreground">{u.email}</p>
                      </td>
                      <td className="py-3 pr-4">
                        <select
                          value={u.planId || 'free'}
                          onChange={(e) => updateUser(u.uid, 'set_plan', e.target.value)}
                          className="rounded-md border border-border bg-background px-2 py-1 text-xs"
                        >
                          {plans.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 pr-4">
                        <Badge variant={u.role === 'admin' ? 'default' : 'secondary'}>
                          {u.role}
                        </Badge>
                      </td>
                      <td className="flex justify-end gap-1.5 py-3">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            updateUser(u.uid, u.role === 'admin' ? 'demote_user' : 'promote_admin')
                          }
                          title="Toggle Admin"
                        >
                          <Shield className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => updateUser(u.uid, u.banned ? 'unban' : 'ban')}
                          title={u.banned ? 'Unban' : 'Ban'}
                        >
                          {u.banned ? (
                            <CheckCircle2 className="h-3.5 w-3.5 text-primary" />
                          ) : (
                            <Ban className="h-3.5 w-3.5 text-destructive" />
                          )}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {section === 'payments' && (
          <div className="space-y-4 rounded-2xl border border-border bg-card p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-bold">Payments ({payments.length})</h2>
              <Button variant="outline" size="sm" onClick={exportPaymentsCsv}>
                <Download className="h-4 w-4" /> Export CSV
              </Button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border text-xs uppercase text-muted-foreground">
                  <tr>
                    <th className="py-3 pr-4">Date</th>
                    <th className="py-3 pr-4">Email</th>
                    <th className="py-3 pr-4">Amount</th>
                    <th className="py-3 pr-4">Status</th>
                    <th className="py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {payments.map((p) => (
                    <tr key={p.id}>
                      <td className="py-3 pr-4">{formatDate(p.createdAt)}</td>
                      <td className="py-3 pr-4">{p.email || p.uid}</td>
                      <td className="py-3 pr-4 font-semibold">
                        {formatCurrency(p.amount, p.currency)}
                      </td>
                      <td className="py-3 pr-4">
                        <Badge
                          variant={
                            p.status === 'captured'
                              ? 'success'
                              : p.status === 'refunded'
                              ? 'warning'
                              : 'destructive'
                          }
                        >
                          {p.status}
                        </Badge>
                      </td>
                      <td className="py-3 text-right">
                        {p.status === 'captured' && (
                          <Button size="sm" variant="outline" onClick={() => refundPayment(p.id)}>
                            Refund
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {section === 'coupons' && (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
            <form onSubmit={createCoupon} className="space-y-3 rounded-2xl border border-border bg-card p-6 md:col-span-5">
              <h2 className="font-display text-xl font-bold">Create Coupon</h2>
              <Input
                required
                placeholder="CODE20"
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={couponType}
                  onChange={(e) => setCouponType(e.target.value as 'percent' | 'flat')}
                  className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
                >
                  <option value="percent">Percent (%)</option>
                  <option value="flat">Flat (INR)</option>
                </select>
                <Input
                  type="number"
                  min={1}
                  value={couponValue}
                  onChange={(e) => setCouponValue(e.target.value)}
                />
              </div>
              <Input
                type="number"
                min={1}
                placeholder="Max uses"
                value={couponMaxUses}
                onChange={(e) => setCouponMaxUses(e.target.value)}
              />
              <Button type="submit" className="w-full">
                <Plus className="h-4 w-4" /> Save Coupon
              </Button>
            </form>
            <div className="space-y-3 md:col-span-7">
              {coupons.map((c) => (
                <div key={c.id} className="flex items-center justify-between rounded-2xl border border-border bg-card p-4">
                  <div>
                    <p className="font-mono font-bold text-primary">{c.code}</p>
                    <p className="text-xs text-muted-foreground">
                      {c.type === 'percent' ? `${c.value}% off` : `₹${c.value} off`} · {c.usedCount}/{c.maxUses} used
                    </p>
                  </div>
                  <Badge variant={c.active ? 'success' : 'secondary'}>
                    {c.active ? 'Active' : 'Inactive'}
                  </Badge>
                </div>
              ))}
            </div>
          </div>
        )}

        {section === 'settings' && (
          <form onSubmit={saveSiteSettings} className="space-y-4 rounded-2xl border border-border bg-card p-6">
            <h2 className="font-display text-xl font-bold">Content & Site Settings</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Site Name</Label>
                <Input
                  value={settings.siteName}
                  onChange={(e) => setSettings({ ...settings, siteName: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Support Email</Label>
                <Input
                  value={settings.supportEmail}
                  onChange={(e) => setSettings({ ...settings, supportEmail: e.target.value })}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Announcement Banner</Label>
              <Input
                value={settings.announcementBanner}
                onChange={(e) => setSettings({ ...settings, announcementBanner: e.target.value })}
              />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={settings.announcementEnabled}
                onChange={(e) => setSettings({ ...settings, announcementEnabled: e.target.checked })}
              />
              Show announcement banner on homepage
            </label>
            <Button type="submit">Save & Revalidate Site</Button>
          </form>
        )}

        {section === 'audit' && (
          <div className="rounded-2xl border border-border bg-card p-6">
            <h2 className="mb-4 font-display text-xl font-bold">Audit Log</h2>
            <div className="space-y-2 text-xs">
              {logs.map((l) => (
                <div key={l.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-background/60 p-3">
                  <div>
                    <span className="font-mono font-bold text-primary">{l.action}</span>{' '}
                    <span className="text-muted-foreground">on {l.targetType}:{l.targetId}</span>{' '}
                    <span>by {l.actorEmail}</span>
                  </div>
                  <span className="text-muted-foreground">{formatDate(l.createdAt)}</span>
                </div>
              ))}
              {logs.length === 0 && <p className="text-muted-foreground">No audit events yet.</p>}
            </div>
          </div>
        )}
      </div>

      {/* Before/After Price Change Confirmation Modal */}
      <Dialog open={Boolean(confirmPriceModal)} onOpenChange={() => setConfirmPriceModal(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Plan Price Change</DialogTitle>
            <DialogDescription>
              Razorpay plans are immutable. Saving creates a new Razorpay Plan ID for new subscribers while existing subscribers keep their current price.
            </DialogDescription>
          </DialogHeader>
          {confirmPriceModal && (
            <div className="space-y-2 rounded-xl border border-border bg-background/60 p-4 text-sm">
              <p>
                <strong>Monthly:</strong>{' '}
                {formatCurrency(confirmPriceModal.before.monthlyPrice, confirmPriceModal.before.currency)} →{' '}
                <span className="font-bold text-primary">
                  {formatCurrency(confirmPriceModal.after.monthlyPrice, confirmPriceModal.after.currency)}
                </span>
              </p>
              <p>
                <strong>Yearly:</strong>{' '}
                {formatCurrency(confirmPriceModal.before.yearlyPrice, confirmPriceModal.before.currency)} →{' '}
                <span className="font-bold text-primary">
                  {formatCurrency(confirmPriceModal.after.yearlyPrice, confirmPriceModal.after.currency)}
                </span>
              </p>
            </div>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirmPriceModal(null)}>
              Cancel
            </Button>
            <Button
              disabled={savingPlan}
              onClick={() => confirmPriceModal && commitPlanSave(confirmPriceModal.after)}
            >
              {savingPlan ? 'Syncing…' : 'Confirm & Sync Razorpay'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
