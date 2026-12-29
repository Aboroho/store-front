import 'server-only';
import { getShippingMethods } from '@/lib/bms/endpoints';
import { isBmsError } from '@/lib/bms/errors';
import { formatMoney } from '@/lib/utils/money';

/**
 * Delivery charges for informational UI (homepage, product page, cart, footer).
 *
 * The only source of truth is BMS: `GET /shipping/methods` exposes the store's
 * charge groups plus its default charge. The storefront never hardcodes a fee, so a
 * change in the BMS shipping settings is reflected everywhere without a deploy.
 * When BMS cannot be reached nothing is shown — no invented numbers.
 */

export interface DeliveryRateView {
  label: string;
  charge: string;
  chargeLabel: string;
}

export interface DeliveryOverview {
  currency: string;
  insideDhaka: DeliveryRateView | null;
  outsideDhaka: DeliveryRateView | null;
  /** True when BMS returned usable figures. */
  configured: boolean;
}

const INSIDE_DHAKA_GROUP_NAMES = ['dhaka', 'inside dhaka', 'dhaka city', 'dhaka metro'];

function matchesDhakaGroup(group: { name?: string | null; districts: string[] }): boolean {
  const name = (group.name ?? '').toLowerCase();
  if (INSIDE_DHAKA_GROUP_NAMES.some((candidate) => name.includes(candidate))) return true;
  return group.districts.some((district) => district.trim().toLowerCase() === 'dhaka');
}

export async function getDeliveryOverview(): Promise<DeliveryOverview> {
  try {
    const methods = await getShippingMethods();
    const currency = methods.currency ?? 'BDT';
    const chargeLabel = (value: string) => formatMoney(value, { currency });

    const dhakaGroup =
      methods.groups.find((group) => matchesDhakaGroup(group)) ??
      methods.groups
        .slice()
        .sort((a, b) => (a.priority ?? 0) - (b.priority ?? 0))
        .find((group) => group.districts.some((district) => district.toLowerCase() === 'dhaka')) ??
      null;

    const insideDhaka: DeliveryRateView | null = dhakaGroup
      ? {
          label: dhakaGroup.name?.trim() || 'Inside Dhaka',
          charge: dhakaGroup.deliveryCharge,
          chargeLabel: chargeLabel(dhakaGroup.deliveryCharge),
        }
      : null;

    // The default charge is the store-wide fallback BMS applies outside every group.
    const fallbackCharge = methods.defaultDeliveryCharge;
    const outsideDhaka: DeliveryRateView | null = fallbackCharge
      ? {
          label: 'Outside Dhaka',
          charge: fallbackCharge,
          chargeLabel: chargeLabel(fallbackCharge),
          ...(insideDhaka && fallbackCharge === insideDhaka.charge
            ? { label: 'Nationwide' }
            : {}),
        }
      : null;

    return {
      currency,
      insideDhaka,
      outsideDhaka,
      configured: Boolean(insideDhaka || outsideDhaka),
    };
  } catch (error) {
    if (!isBmsError(error)) throw error;
    return { currency: 'BDT', insideDhaka: null, outsideDhaka: null, configured: false };
  }
}
