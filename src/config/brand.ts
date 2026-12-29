/**
 * Brand configuration.
 *
 * Runtime branding (name, logo, contact details, SEO defaults, COD switches) comes
 * from `GET /site` in BMS. These values are the fallback identity and the static
 * navigation structure, which is a storefront presentation concern.
 */

export const BRAND = {
  name: 'Tasnim',
  tagline: 'The art of elegance',
  description:
    "Tasnim curates women's shoes and bags for Bangladesh — elegant, considered pieces, imported and selected with care.",
  locale: 'en_BD',
  country: 'Bangladesh',
  currency: 'BDT',
  currencySymbol: '৳',
  /** Shown only when BMS does not provide contact details. */
  fallbackContact: {
    email: 'hello@tasnim.example',
    phone: '',
  },
} as const;

export interface NavItem {
  label: string;
  href: string;
}

/**
 * Primary navigation. Every target exists and is meaningful: there is no BMS filter
 * for "sale" or "popular", so those entry points are deliberately absent rather than
 * pointing at an unrelated sort order.
 */
export const PRIMARY_NAV: NavItem[] = [
  { label: 'New in', href: '/products?sort=newest' },
  { label: 'Shoes', href: '/categories/shoes' },
  { label: 'Bags', href: '/categories/bags' },
  { label: 'Shop all', href: '/products' },
  { label: 'Our story', href: '/about' },
];

export const FOOTER_NAV: Array<{ title: string; items: NavItem[] }> = [
  {
    title: 'Shop',
    items: [
      { label: 'All products', href: '/products' },
      { label: 'Categories', href: '/categories' },
      { label: 'Search', href: '/search' },
      { label: 'Wishlist', href: '/wishlist' },
    ],
  },
  {
    title: 'Help',
    items: [
      { label: 'Track your order', href: '/track-order' },
      { label: 'Shipping policy', href: '/shipping-policy' },
      { label: 'Returns & exchange', href: '/return-and-exchange' },
      { label: 'Contact us', href: '/contact' },
    ],
  },
  {
    title: 'About',
    items: [
      { label: 'Our story', href: '/about' },
      { label: 'Privacy policy', href: '/privacy-policy' },
      { label: 'Terms & conditions', href: '/terms-and-conditions' },
      { label: 'My account', href: '/account' },
    ],
  },
];

/** Policy pages resolve to CMS slugs in BMS when they exist. */
export const POLICY_PAGES: Record<string, { title: string; slug: string }> = {
  'privacy-policy': { title: 'Privacy policy', slug: 'privacy-policy' },
  'terms-and-conditions': { title: 'Terms & conditions', slug: 'terms-and-conditions' },
  'return-and-exchange': { title: 'Returns & exchange', slug: 'return-and-exchange' },
  'shipping-policy': { title: 'Shipping policy', slug: 'shipping-policy' },
  about: { title: 'Our story', slug: 'about-us' },
  contact: { title: 'Contact us', slug: 'contact' },
};
