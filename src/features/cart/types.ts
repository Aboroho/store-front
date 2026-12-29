/** UI view models for the cart and quotes. */

export interface CartLineView {
  stockItemId: string;
  quantity: number;
  title: string;
  variant?: string;
  sku?: string;
  imageUrl?: string;
  productSlug?: string;
  unitPrice?: string;
  lineTotal?: string;
  available?: number;
  sufficient: boolean;
}

export interface CartTotalsView {
  currency: string;
  subtotal?: string;
  discount?: string;
  deliveryCharge?: string;
  total?: string;
  couponCode?: string;
  couponValid?: boolean;
  couponMessage?: string;
}

export interface CartView {
  cartId: string;
  lines: CartLineView[];
  itemCount: number;
  totals: CartTotalsView;
  expiresAt?: string;
  hasUnavailableItems: boolean;
}
