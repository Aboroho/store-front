'use client';

import type { ReactNode } from 'react';
import { AnalyticsProvider } from '@/components/analytics/analytics-provider';
import { ToastProvider } from '@/components/ui/toast';
import type { AnalyticsConfigView } from '@/lib/analytics/types';

export function Providers({
  analyticsConfig,
  children,
}: {
  analyticsConfig: AnalyticsConfigView;
  children: ReactNode;
}) {
  return (
    <AnalyticsProvider config={analyticsConfig}>
      <ToastProvider>{children}</ToastProvider>
    </AnalyticsProvider>
  );
}
