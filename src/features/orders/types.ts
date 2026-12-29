/** UI view models for orders and tracking. */

export interface OrderLineView {
  title: string;
  variant?: string;
  sku?: string;
  quantity: number;
  unitPrice?: string;
  lineTotal?: string;
  statusLabel?: string;
}

export interface OrderSummaryView {
  id: string;
  code: string;
  statusLabel: string;
  paymentStatusLabel: string;
  createdAt?: string;
  total?: string;
  itemCount: number;
}

export interface TrackingTimelineView {
  status: string;
  label: string;
  scope?: string;
  at?: string;
}

export interface CourierTrackingView {
  provider?: string;
  trackingCode?: string;
  trackingUrl?: string;
  status?: string;
  submittedAt?: string;
}

export interface OrderTrackView {
  id: string;
  code: string;
  statusLabel: string;
  courierStatusLabel?: string;
  paymentMethodLabel: string;
  paymentStatusLabel: string;
  createdAt?: string;
  updatedAt?: string;
  subtotal?: string;
  discount?: string;
  deliveryCharge?: string;
  customerCollectable?: string;
  currency: string;
  lines: OrderLineView[];
  tracking?: CourierTrackingView;
  timeline: TrackingTimelineView[];
  deliveryAddress?: string;
  deliveryDistrict?: string;
  deliveryUpazila?: string;
  customerName?: string;
  customerPhone?: string;
}
