'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  CreditCard,
  Download,
  CheckCircle2,
  AlertTriangle,
  Tag,
  XCircle,
} from 'lucide-react';
import PricingSection from '@/components/pricing/PricingSection';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { formatCurrency, formatDate } from '@/lib/utils';
import type { PaymentRecord, PlanRecord, SubscriptionRecord } from '@/lib/types';

declare global {
  interface Window {
    Razorpay?: new (opts: Record<string, unknown>) => { open: () => void };
  }
}

interface BillingClientProps {
  userEmail: string;
  userName: string;
  gstin?: string;
  plans: PlanRecord[];
  subscription: SubscriptionRecord | null;
  payments: PaymentRecord[];
}

export default function BillingClient({
  userEmail,
  userName,
  gstin: initialGstin = '',
  plans,
  subscription,
  payments,
}: BillingClientProps) {
  const { toast } = useToast();
  const router = useRouter();
  const [loadingPlanId, setLoadingPlanId] = useState<string | null>(null);
  const [couponCode, setCouponCode] = useState('');
  const [couponStatus, setCouponStatus] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [invoicePayment, setInvoicePayment] = useState<PaymentRecord | null>(null);
  const [gstin, setGstin] = useState(initialGstin);

  useEffect(() => {
    if (document.getElementById('razorpay-checkout-js')) return;
    const script = document.createElement('script');
    script.id = 'razorpay-checkout-js';
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    document.body.appendChild(script);
  }, []);

  async function validateCoupon() {
    if (!couponCode.trim()) return;
    const res = await fetch('/api/coupons/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: couponCode.trim() }),
    });
    const data = await res.json();
    if (data.valid) {
      setCouponStatus(
        `Applied ${data.code}: ${
          data.type === 'percent' ? `${data.value}% off` : `₹${data.value} off`
        }`
      );
    } else {
      setCouponStatus(data.reason || 'Invalid coupon.');
    }
  }

  async function handleSelectPlan(plan: PlanRecord, cycle: 'monthly' | 'yearly') {
    if (!window.Razorpay) {
      toast({
        title: 'Razorpay is still loading',
        description: 'Please try again in a second.',
        variant: 'error',
      });
      return;
    }

    setLoadingPlanId(plan.id);
    try {
      const res = await fetch('/api/razorpay/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          planId: plan.id,
          cycle,
          couponCode: couponCode.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not initiate payment.');

      const rz = new window.Razorpay({
        key: data.keyId,
        subscription_id: data.subscriptionId,
        order_id: data.orderId,
        name: 'Cutline',
        description: `${plan.name} (${cycle})`,
        prefill: { name: userName, email: userEmail },
        theme: { color: '#2dd4bf' },
        handler: async (response: Record<string, string>) => {
          const verifyRes = await fetch('/api/razorpay/verify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              planId: plan.id,
              cycle,
              ...response,
            }),
          });
          if (verifyRes.ok) {
            toast({
              title: `Welcome to Cutline ${plan.name}!`,
              description: 'Your plan limits are now active.',
              variant: 'success',
            });
            router.refresh();
          } else {
            toast({
              title: 'Verification pending',
              description: 'We will confirm via Razorpay webhook shortly.',
              variant: 'error',
            });
          }
        },
      });
      rz.open();
    } catch (err) {
      toast({
        title: 'Checkout error',
        description: err instanceof Error ? err.message : 'Something went wrong.',
        variant: 'error',
      });
    } finally {
      setLoadingPlanId(null);
    }
  }

  async function handleCancel() {
    if (!confirm('Cancel your subscription at the end of the current billing period?')) return;
    setCancelling(true);
    try {
      const res = await fetch('/api/razorpay/cancel', { method: 'POST' });
      if (!res.ok) throw new Error('Cancel failed');
      toast({ title: 'Subscription scheduled for cancellation', variant: 'success' });
      router.refresh();
    } catch {
      toast({ title: 'Could not cancel subscription', variant: 'error' });
    } finally {
      setCancelling(false);
    }
  }

  const activePlanId = subscription?.planId || 'free';
  const activePlan = plans.find((p) => p.id === activePlanId) ?? plans[0];

  return (
    <div className="space-y-10">
      {/* Current Subscription Summary */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        <div className="rounded-2xl border border-border bg-card p-6 md:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Current Plan
              </p>
              <div className="mt-1 flex items-center gap-3">
                <h2 className="font-display text-2xl font-extrabold">{activePlan?.name || 'Free'}</h2>
                <Badge variant={subscription?.status === 'active' ? 'success' : 'secondary'}>
                  {subscription?.status || 'free'}
                </Badge>
              </div>
            </div>
            {subscription?.status === 'active' && !subscription.cancelAtPeriodEnd && (
              <Button variant="outline" size="sm" onClick={handleCancel} disabled={cancelling}>
                <XCircle className="h-4 w-4 text-destructive" />
                {cancelling ? 'Cancelling…' : 'Cancel subscription'}
              </Button>
            )}
          </div>

          <div className="mt-4 flex flex-wrap gap-6 text-sm text-muted-foreground">
            <span>
              Billing cycle:{' '}
              <strong className="text-foreground capitalize">
                {subscription?.billingCycle || 'Free'}
              </strong>
            </span>
            {subscription?.currentPeriodEnd && (
              <span>
                Next renewal:{' '}
                <strong className="text-foreground">
                  {formatDate(subscription.currentPeriodEnd)}
                </strong>
              </span>
            )}
          </div>

          {subscription?.status === 'grace_period' && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-400">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              Recent renewal failed. Your Pro features stay active during the grace period—please
              re-subscribe or update your payment method.
            </div>
          )}
        </div>

        {/* Coupon Box */}
        <div className="rounded-2xl border border-border bg-card p-6">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <Tag className="h-3.5 w-3.5 text-primary" /> Promo / Coupon Code
          </p>
          <div className="mt-3 flex gap-2">
            <Input
              placeholder="CREATOR20"
              value={couponCode}
              onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
            />
            <Button type="button" variant="secondary" onClick={validateCoupon}>
              Apply
            </Button>
          </div>
          {couponStatus && <p className="mt-2 text-xs text-primary">{couponStatus}</p>}
        </div>
      </div>

      {/* Upgrade / Switch Plans */}
      <div>
        <h2 className="mb-6 font-display text-2xl font-bold">Plans & Upgrades</h2>
        <PricingSection
          plans={plans}
          currentPlanId={activePlanId}
          onSelectPlan={handleSelectPlan}
          loadingPlanId={loadingPlanId}
        />
      </div>

      {/* Payment History & GST Invoice */}
      <div className="rounded-2xl border border-border bg-card p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <CreditCard className="h-5 w-5 text-primary" />
            <h2 className="font-display text-xl font-bold">Payment History</h2>
          </div>
          <div className="flex items-center gap-2">
            <Input
              placeholder="Optional GSTIN for invoices"
              value={gstin}
              onChange={(e) => setGstin(e.target.value.toUpperCase())}
              className="h-8 w-52 text-xs"
            />
          </div>
        </div>

        {payments.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            No payments recorded yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="py-3 pr-4">Date</th>
                  <th className="py-3 pr-4">Plan</th>
                  <th className="py-3 pr-4">Amount</th>
                  <th className="py-3 pr-4">Method</th>
                  <th className="py-3 pr-4">Status</th>
                  <th className="py-3 text-right">Invoice</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td className="py-3 pr-4">{formatDate(p.createdAt)}</td>
                    <td className="py-3 pr-4 capitalize">{p.planId}</td>
                    <td className="py-3 pr-4 font-semibold">
                      {formatCurrency(p.amount, p.currency)}
                    </td>
                    <td className="py-3 pr-4 uppercase text-xs text-muted-foreground">
                      {p.method || 'UPI/Card'}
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
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setInvoicePayment(p)}
                      >
                        <Download className="h-3.5 w-3.5" /> Receipt
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Printable GST Invoice Modal */}
      {invoicePayment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-border bg-white p-8 text-slate-900 shadow-2xl">
            <div className="flex items-start justify-between border-b pb-4">
              <div>
                <h3 className="text-xl font-extrabold">CUTLINE TAX INVOICE</h3>
                <p className="text-xs text-slate-500">
                  Invoice #{invoicePayment.invoiceNumber || invoicePayment.id.slice(0, 8)}
                </p>
              </div>
              <CheckCircle2 className="h-6 w-6 text-emerald-600" />
            </div>
            <div className="mt-4 space-y-2 text-sm">
              <p><strong>Billed to:</strong> {userName} ({userEmail})</p>
              {gstin && <p><strong>Customer GSTIN:</strong> {gstin}</p>}
              <p><strong>Date:</strong> {formatDate(invoicePayment.createdAt)}</p>
              <p><strong>Plan:</strong> Cutline {invoicePayment.planId.toUpperCase()}</p>
              <p><strong>Amount Paid:</strong> {formatCurrency(invoicePayment.amount, invoicePayment.currency)}</p>
              <p><strong>Payment ID:</strong> {invoicePayment.razorpayPaymentId}</p>
            </div>
            <div className="mt-6 flex justify-end gap-2 print:hidden">
              <Button variant="outline" onClick={() => setInvoicePayment(null)}>
                Close
              </Button>
              <Button onClick={() => window.print()}>Print / Save PDF</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
