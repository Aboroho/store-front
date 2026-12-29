import { ExternalLink, Package } from 'lucide-react';
import type { OrderTrackView } from '@/features/orders/types';
import { formatMoney } from '@/lib/utils/money';

/**
 * Customer-facing order tracking. Timeline entries, courier details and statuses come
 * from BMS only — nothing is inferred or invented here.
 */
export function TrackingDetails({ order }: { order: OrderTrackView }) {
  return (
    <div className="rounded-[4px] border border-line bg-surface">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
        <div>
          <p className="text-[0.6875rem] uppercase tracking-[0.16em] text-ink-soft">Order</p>
          <p className="text-[1.125rem] font-medium tracking-wide text-ink">{order.code}</p>
          {order.createdAt ? (
            <p className="mt-0.5 text-[0.75rem] text-ink-soft">
              Placed {new Date(order.createdAt).toLocaleDateString('en-GB', {
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              })}
            </p>
          ) : null}
        </div>
        <div className="text-right">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1 text-[0.75rem] font-medium text-primary">
            <Package className="h-3.5 w-3.5" aria-hidden="true" />
            {order.statusLabel}
          </span>
          <p className="mt-1 text-[0.75rem] text-ink-soft">{order.paymentStatusLabel}</p>
        </div>
      </div>

      {order.timeline.length > 0 ? (
        <div className="border-b border-line px-5 py-4">
          <h3 className="mb-3 text-[0.6875rem] uppercase tracking-[0.16em] text-ink-soft">Timeline</h3>
          <ol className="space-y-3">
            {order.timeline.map((entry, index) => (
              <li key={`${entry.status}-${index}`} className="flex gap-3">
                <span
                  aria-hidden="true"
                  className="mt-1.5 inline-flex h-2 w-2 shrink-0 rounded-full bg-primary"
                />
                <div>
                  <p className="text-[0.875rem] text-ink">{entry.label}</p>
                  {entry.at ? (
                    <time dateTime={entry.at} className="text-[0.75rem] text-ink-soft">
                      {new Date(entry.at).toLocaleString('en-GB', {
                        day: 'numeric',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </time>
                  ) : null}
                </div>
              </li>
            ))}
          </ol>
        </div>
      ) : null}

      {order.tracking?.trackingCode ? (
        <div className="border-b border-line px-5 py-4">
          <h3 className="text-[0.6875rem] uppercase tracking-[0.16em] text-ink-soft">Courier</h3>
          <p className="mt-1 text-[0.875rem] text-ink">
            {order.tracking.provider ?? 'Courier'} · {order.tracking.trackingCode}
            {order.tracking.status ? ` · ${order.courierStatusLabel ?? order.tracking.status}` : ''}
          </p>
          {order.tracking.trackingUrl ? (
            <a
              href={order.tracking.trackingUrl}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="mt-1 inline-flex items-center gap-1 text-[0.8125rem] font-medium text-primary hover:underline"
            >
              Open courier tracking
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          ) : null}
        </div>
      ) : null}

      <ul className="divide-y divide-line px-5">
        {order.lines.map((line, index) => (
          <li key={`${line.sku ?? line.title}-${index}`} className="flex items-start justify-between gap-4 py-3">
            <div>
              <p className="text-[0.9375rem] text-ink">{line.title}</p>
              <p className="text-[0.8125rem] text-ink-soft">
                {line.variant ? `${line.variant} · ` : ''}Qty {line.quantity}
                {line.statusLabel ? ` · ${line.statusLabel}` : ''}
              </p>
            </div>
            <p className="shrink-0 text-[0.875rem] tabular-nums text-ink">
              {formatMoney(line.lineTotal ?? line.unitPrice)}
            </p>
          </li>
        ))}
      </ul>

      <dl className="space-y-2 border-t border-line px-5 py-4 text-[0.875rem]">
        <div className="flex justify-between">
          <dt className="text-ink-soft">Subtotal</dt>
          <dd className="tabular-nums">{formatMoney(order.subtotal)}</dd>
        </div>
        {order.discount && order.discount !== '0.00' ? (
          <div className="flex justify-between text-success">
            <dt>Discount</dt>
            <dd className="tabular-nums">−{formatMoney(order.discount)}</dd>
          </div>
        ) : null}
        <div className="flex justify-between">
          <dt className="text-ink-soft">Delivery</dt>
          <dd className="tabular-nums">{formatMoney(order.deliveryCharge)}</dd>
        </div>
        <div className="flex justify-between border-t border-line pt-2 font-medium">
          <dt>Collectable on delivery</dt>
          <dd className="tabular-nums">{formatMoney(order.customerCollectable)}</dd>
        </div>
      </dl>
    </div>
  );
}
