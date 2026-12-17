'use client';

import dynamic from 'next/dynamic';
import { Skeleton } from '@/components/ui/label';
import type {
  AuditLogRecord,
  CouponRecord,
  PaymentRecord,
  PlanRecord,
  SiteSettings,
  UserProfile,
} from '@/lib/types';

const AdminDashboardClient = dynamic(() => import('./AdminDashboardClient'), {
  ssr: false,
  loading: () => (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      <Skeleton className="h-72 rounded-2xl lg:col-span-3" />
      <div className="space-y-4 lg:col-span-9">
        <div className="grid grid-cols-3 gap-4">
          <Skeleton className="h-24 rounded-2xl" />
          <Skeleton className="h-24 rounded-2xl" />
          <Skeleton className="h-24 rounded-2xl" />
        </div>
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    </div>
  ),
});

interface LazyAdminDashboardProps {
  initialPlans: PlanRecord[];
  initialUsers: UserProfile[];
  initialPayments: PaymentRecord[];
  initialCoupons: CouponRecord[];
  initialLogs: AuditLogRecord[];
  initialSettings: SiteSettings;
}

export default function LazyAdminDashboard(props: LazyAdminDashboardProps) {
  return <AdminDashboardClient {...props} />;
}
