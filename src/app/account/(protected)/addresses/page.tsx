import type { Metadata } from 'next';
import { AddressManager } from '@/components/account/address-manager';
import { getAddresses } from '@/features/customer/service';
import { listDistricts } from '@/features/checkout/locations';
import { buildPageMetadata } from '@/lib/seo/metadata';
import { getSite } from '@/lib/site';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const site = await getSite();
  return buildPageMetadata({
    title: 'Your addresses',
    path: '/account/addresses',
    noindex: true,
    siteName: site.name,
  });
}

export default async function AddressesPage() {
  const [addresses, districts] = await Promise.all([getAddresses(), listDistricts()]);

  return (
    <div>
      <div className="mb-4">
        <h2 className="font-display text-xl text-ink">Delivery addresses</h2>
        <p className="mt-1 text-[0.8125rem] text-ink-soft">
          Saved addresses fill in automatically at checkout. District and upazila names come from
          our delivery system.
        </p>
      </div>
      <AddressManager addresses={addresses} districts={districts} />
    </div>
  );
}
