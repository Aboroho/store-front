import 'server-only';
import { revalidatePath } from 'next/cache';
import {
  addAddress,
  changePassword,
  confirmPasswordReset,
  createCart,
  deleteAddress,
  listAddresses,
  loginCustomer,
  logoutCustomer,
  mergeCart,
  mergeWishlist,
  registerCustomer,
  requestPasswordReset,
  updateAddress,
  updateCustomer,
} from '@/lib/bms/endpoints';
import { isBmsError } from '@/lib/bms/errors';
import type { CustomerSession } from '@/lib/bms/types';
import { clearCustomerSession, getCustomerToken, saveCustomerSession } from '@/lib/session/customer';
import {
  clearGuestWishlistToken,
  getGuestWishlistToken,
} from '@/lib/session/wishlist';
import { getCartSnapshot } from '@/features/cart/service';
import { getStoredCart, saveCart } from '@/lib/session/cart';
import type { AddressView, CustomerView } from './types';

/**
 * Customer account service. All customer data lives in BMS; the storefront stores
 * only the sealed session cookie.
 */

interface LoginInput {
  login: string;
  password: string;
}

interface RegisterInput {
  name: string;
  email: string;
  phone: string;
  password: string;
}

async function handleSessionCreated(session: CustomerSession): Promise<void> {
  await saveCustomerSession(session);
  await mergeGuestStateAfterLogin();
  revalidatePath('/', 'layout');
}

/**
 * Guest → account state transfer.
 *
 * Both merges are best-effort: a failure must never block sign-in, and the shopper
 * keeps their guest cart and wishlist if BMS declines the merge.
 */
async function mergeGuestStateAfterLogin(): Promise<void> {
  const customerToken = await getCustomerToken();
  if (!customerToken) return;

  const guestWishlistToken = await getGuestWishlistToken();
  if (guestWishlistToken) {
    try {
      await mergeWishlist({ customerToken, guestToken: guestWishlistToken });
      await clearGuestWishlistToken();
    } catch (error) {
      if (!isBmsError(error)) throw error;
    }
  }

  const stored = await getStoredCart();
  if (!stored) return;
  const snapshot = await getCartSnapshot().catch(() => null);
  if (!snapshot || snapshot.cart.items.length === 0) return;

  try {
    const target = await createCart();
    if (!target.cartToken) return;
    const merged = await mergeCart(
      { cartId: target.id, cartToken: target.cartToken, customerToken },
      { sourceCartId: snapshot.cart.id, sourceCartToken: snapshot.stored.cartToken },
    );
    await saveCart({
      cartId: merged.id ?? target.id,
      cartToken: merged.cartToken ?? target.cartToken,
      expiresAt: merged.expiresAt ?? undefined,
    });
  } catch (error) {
    if (!isBmsError(error)) throw error;
    // Keep the guest cart: the shopper should never lose their basket at sign-in.
  }
}

export async function login(input: LoginInput): Promise<void> {
  const session = await loginCustomer({ login: input.login.trim(), password: input.password });
  await handleSessionCreated(session);
}

export async function register(input: RegisterInput): Promise<void> {
  const session = await registerCustomer({
    name: input.name.trim(),
    email: input.email.trim().toLowerCase(),
    phone: input.phone.trim(),
    password: input.password,
  });
  await handleSessionCreated(session);
}

export async function logout(): Promise<void> {
  const token = await getCustomerToken();
  if (token) {
    try {
      await logoutCustomer({ customerToken: token });
    } catch (error) {
      if (!isBmsError(error)) throw error;
    }
  }
  await clearCustomerSession();
  revalidatePath('/', 'layout');
}

export async function updateProfile(
  input: { name?: string; phone?: string; altPhone?: string | null; email?: string },
): Promise<CustomerView> {
  const token = await getCustomerToken();
  if (!token) throw new Error('NOT_SIGNED_IN');
  const customer = await updateCustomer({ customerToken: token }, input);
  revalidatePath('/account');
  return {
    id: customer.id,
    name: customer.name,
    email: customer.email ?? undefined,
    phone: customer.phone ?? undefined,
    altPhone: customer.altPhone ?? undefined,
    addresses: (customer.addresses ?? []).map(mapAddress),
  };
}

function mapAddress(address: {
  id?: string;
  label?: string | null;
  addressLine: string;
  district: string;
  upazila?: string | null;
  postCode?: string | null;
  isDefault?: boolean | null;
}): AddressView {
  return {
    id: address.id,
    label: address.label ?? undefined,
    addressLine: address.addressLine,
    district: address.district,
    upazila: address.upazila ?? undefined,
    postCode: address.postCode ?? undefined,
    isDefault: address.isDefault === true,
  };
}

export async function getAddresses(): Promise<AddressView[]> {
  const token = await getCustomerToken();
  if (!token) return [];
  const addresses = await listAddresses({ customerToken: token });
  return addresses.map(mapAddress);
}

export async function createAddress(input: {
  label?: string;
  addressLine: string;
  district: string;
  upazila?: string;
  postCode?: string;
  isDefault?: boolean;
}): Promise<AddressView> {
  const token = await getCustomerToken();
  if (!token) throw new Error('NOT_SIGNED_IN');
  const address = await addAddress({ customerToken: token }, input);
  revalidatePath('/account/addresses');
  return mapAddress(address);
}

export async function editAddress(
  addressId: string,
  input: {
    label?: string;
    addressLine: string;
    district: string;
    upazila?: string;
    postCode?: string;
    isDefault?: boolean;
  },
): Promise<void> {
  const token = await getCustomerToken();
  if (!token) throw new Error('NOT_SIGNED_IN');
  await updateAddress({ customerToken: token }, addressId, input);
  revalidatePath('/account/addresses');
}

export async function removeAddress(addressId: string): Promise<void> {
  const token = await getCustomerToken();
  if (!token) throw new Error('NOT_SIGNED_IN');
  await deleteAddress({ customerToken: token }, addressId);
  revalidatePath('/account/addresses');
}

export async function changeAccountPassword(input: {
  currentPassword: string;
  newPassword: string;
}): Promise<void> {
  const token = await getCustomerToken();
  if (!token) throw new Error('NOT_SIGNED_IN');
  await changePassword({ customerToken: token }, input);
}

export async function sendPasswordReset(email: string): Promise<void> {
  await requestPasswordReset({ email: email.trim().toLowerCase(), resetPath: '/account/reset-password' });
}

export async function resetPassword(token: string, password: string): Promise<void> {
  await confirmPasswordReset({ token, password });
}
