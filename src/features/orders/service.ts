import 'server-only';
import {
  cancelOrder,
  getOrder,
  getOrderTracking,
  listOrders,
  trackGuestOrder,
} from '@/lib/bms/endpoints';
import { isBmsError } from '@/lib/bms/errors';
import { mapOrderTracking, customerStatusLabel, paymentStatusLabel } from '@/lib/bms/mappers';
import type { OrderTrackView, OrderSummaryView } from './types';
import { getCustomerToken } from '@/lib/session/customer';

export interface OrderListResult {
  orders: OrderSummaryView[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
}

export async function listMyOrders(page = 1): Promise<OrderListResult> {
  const token = await getCustomerToken();
  if (!token) return { orders: [], pagination: { page, pageSize: 20, total: 0, totalPages: 0 } };

  const response = await listOrders({ customerToken: token }, { page, pageSize: 20 });
  return {
    orders: response.orders.map((order) => ({
      id: order.id,
      code: order.code,
      statusLabel: customerStatusLabel(order.status, order.statusLabel),
      paymentStatusLabel: paymentStatusLabel(order.paymentStatus),
      createdAt: order.createdAt ?? undefined,
      total: order.total ?? order.customerCollectable ?? undefined,
      itemCount: (order.items ?? []).reduce((sum, line) => sum + line.quantity, 0),
    })),
    pagination: response.pagination,
  };
}

export async function getMyOrder(orderId: string): Promise<OrderTrackView | null> {
  const token = await getCustomerToken();
  if (!token) return null;
  try {
    const order = await getOrder({ customerToken: token }, orderId);
    return mapOrderTracking({ ...order, timeline: [] });
  } catch (error) {
    if (isBmsError(error) && (error.status === 404 || error.status === 401)) return null;
    throw error;
  }
}

export async function getMyOrderTracking(orderId: string): Promise<OrderTrackView | null> {
  const token = await getCustomerToken();
  if (!token) return null;
  try {
    const tracking = await getOrderTracking({ customerToken: token }, orderId);
    return mapOrderTracking(tracking);
  } catch (error) {
    if (isBmsError(error) && (error.status === 404 || error.status === 401)) return null;
    throw error;
  }
}

export async function cancelMyOrder(orderId: string, reason: string): Promise<void> {
  const token = await getCustomerToken();
  if (!token) throw new Error('NOT_SIGNED_IN');
  await cancelOrder({ customerToken: token }, orderId, reason);
}

/**
 * Guest tracking. Wrong code and wrong phone produce the same failure so the API
 * (and this layer) never reveals whether an order code exists.
 */
export async function trackOrderAsGuest(code: string, phone: string): Promise<OrderTrackView | null> {
  try {
    const order = await trackGuestOrder({ code: code.trim(), phone: phone.trim() });
    return mapOrderTracking(order);
  } catch (error) {
    if (isBmsError(error) && (error.status === 404 || error.status === 401 || error.status === 422)) {
      return null;
    }
    throw error;
  }
}
