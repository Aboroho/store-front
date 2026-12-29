/**
 * Mock BMS catalogue data — DEVELOPMENT AND TEST FIXTURE ONLY.
 *
 * This file is not part of the production storefront and is never bundled into the
 * Next.js build. It exists so the storefront can be exercised (and browser-tested)
 * without access to a live BMS instance. In production the storefront reads all
 * product, price, stock and content data from the real BMS Ecommerce API.
 */

const IMG = '/images/products';

export const categories = [
  { id: 'cat_shoes', name: 'Shoes', slug: 'shoes', description: 'Heels, flats and sandals.', imageUrl: `${IMG}/heels-nude.jpg`, productCount: 6 },
  { id: 'cat_bags', name: 'Bags', slug: 'bags', description: 'Totes, shoulder bags and slings.', imageUrl: `${IMG}/tote-cognac.jpg`, productCount: 6 },
  { id: 'cat_heels', name: 'Heels', slug: 'heels', description: 'Elevated shapes for evenings.', imageUrl: `${IMG}/heels-nude.jpg`, productCount: 2 },
  { id: 'cat_flats', name: 'Flats', slug: 'flats', description: 'Everyday ease.', imageUrl: `${IMG}/flats-black.jpg`, productCount: 2 },
  { id: 'cat_sandals', name: 'Sandals', slug: 'sandals', description: 'Warm-weather essentials.', imageUrl: `${IMG}/sandals-tan.jpg`, productCount: 2 },
  { id: 'cat_totes', name: 'Tote bags', slug: 'totes', description: 'Roomy, structured, dependable.', imageUrl: `${IMG}/tote-cognac.jpg`, productCount: 2 },
  { id: 'cat_shoulder', name: 'Shoulder bags', slug: 'shoulder-bags', description: 'Compact and elegant.', imageUrl: `${IMG}/shoulder-black.jpg`, productCount: 2 },
  { id: 'cat_sling', name: 'Sling bags', slug: 'sling-bags', description: 'Hands-free pieces.', imageUrl: `${IMG}/sling-cream.jpg`, productCount: 2 },
];

export const brands = [
  { id: 'brand_atelier', name: 'Tasnim Atelier', slug: 'tasnim-atelier', logoUrl: null, description: 'House label.' },
  { id: 'brand_lune', name: 'Maison Lune', slug: 'maison-lune', logoUrl: null, description: 'Imported capsule.' },
];

const attribute = (name, value, id) => ({
  attributeId: `attr_${name.toLowerCase()}`,
  attribute: name,
  valueId: id,
  value,
});

function variant({ id, sku, title, price, listPrice, attributes, available, imageUrl }) {
  return {
    id,
    sku,
    title,
    variant: attributes.map((entry) => entry.value).join(' / '),
    price,
    listPrice: listPrice ?? price,
    sellingPrice: listPrice ?? price,
    discountPrice: price,
    onSale: Boolean(listPrice && listPrice !== price),
    attributes,
    available,
    inStock: available > 0,
    imageUrl,
  };
}

function buildProducts() {
  const base = [
    {
      id: 'prod_heels_aria',
      title: 'Aria pointed heel',
      slug: 'aria-pointed-heel',
      category: 'Heels',
      categorySlug: 'heels',
      brand: 'Tasnim Atelier',
      brandSlug: 'tasnim-atelier',
      imageUrl: `${IMG}/heels-nude.jpg`,
      featured: true,
      shortDescription: 'A slim pointed heel in soft nude leather with a gently cushioned footbed.',
      descriptionHtml:
        '<p>A slim, confident silhouette in supple nude leather. The Aria sits on a 7 cm heel with a lightly padded insole, so it works from morning meetings to evening plans.</p><ul><li>Soft leather upper and lining</li><li>7 cm covered heel</li><li>Cushioned footbed</li></ul>',
      specifications: [
        { label: 'Upper', value: 'Nude leather' },
        { label: 'Heel height', value: '7 cm' },
        { label: 'Sole', value: 'Rubber' },
        { label: 'Origin', value: 'Imported' },
      ],
      sizes: ['36', '37', '38', '39', '40'],
      price: '3200.00',
      listPrice: '3800.00',
      stock: { '36': 3, '37': 6, '38': 8, '39': 4, '40': 0 },
    },
    {
      id: 'prod_flats_mira',
      title: 'Mira ballet flat',
      slug: 'mira-ballet-flat',
      category: 'Flats',
      categorySlug: 'flats',
      brand: 'Tasnim Atelier',
      brandSlug: 'tasnim-atelier',
      imageUrl: `${IMG}/flats-black.jpg`,
      featured: true,
      shortDescription: 'A soft black leather ballet flat with a fine bow — the quiet everyday pair.',
      descriptionHtml:
        '<p>Black leather, almond toe, a fine grosgrain bow. The Mira is the pair you keep by the door: light enough to walk in all day, structured enough to look considered.</p>',
      specifications: [
        { label: 'Upper', value: 'Black leather' },
        { label: 'Sole', value: 'Leather with rubber grip' },
        { label: 'Origin', value: 'Imported' },
      ],
      sizes: ['36', '37', '38', '39', '40'],
      price: '2450.00',
      listPrice: '2450.00',
      stock: { '36': 4, '37': 5, '38': 7, '39': 5, '40': 2 },
    },
    {
      id: 'prod_sandals_sana',
      title: 'Sana block-heel sandal',
      slug: 'sana-block-heel-sandal',
      category: 'Sandals',
      categorySlug: 'sandals',
      brand: 'Maison Lune',
      brandSlug: 'maison-lune',
      imageUrl: `${IMG}/sandals-tan.jpg`,
      featured: true,
      shortDescription: 'Tan leather straps on a steady block heel.',
      descriptionHtml:
        '<p>Tan leather straps, an adjustable ankle buckle and a 6 cm block heel that stays steady on uneven pavements.</p>',
      specifications: [
        { label: 'Upper', value: 'Tan leather' },
        { label: 'Heel height', value: '6 cm block' },
        { label: 'Origin', value: 'Imported' },
      ],
      sizes: ['37', '38', '39', '40', '41'],
      price: '2950.00',
      listPrice: '3400.00',
      stock: { '37': 2, '38': 4, '39': 6, '40': 3, '41': 1 },
    },
    {
      id: 'prod_tote_noor',
      title: 'Noor structured tote',
      slug: 'noor-structured-tote',
      category: 'Tote bags',
      categorySlug: 'totes',
      brand: 'Tasnim Atelier',
      brandSlug: 'tasnim-atelier',
      imageUrl: `${IMG}/tote-cognac.jpg`,
      featured: true,
      shortDescription: 'A cognac leather tote that holds a laptop, a notebook and the rest of it.',
      descriptionHtml:
        '<p>Full-grain cognac leather with a soft hand and a firm base. Two top handles, a zip pocket inside and room for a 14-inch laptop.</p><ul><li>Full-grain leather</li><li>Cotton twill lining</li><li>Gold-tone hardware</li></ul>',
      specifications: [
        { label: 'Material', value: 'Full-grain leather' },
        { label: 'Dimensions', value: '32 × 27 × 12 cm' },
        { label: 'Closure', value: 'Magnetic flap' },
        { label: 'Origin', value: 'Imported' },
      ],
      colours: [
        { value: 'Cognac', image: `${IMG}/tote-cognac.jpg`, price: '4200.00', listPrice: '4800.00', stock: 6 },
        { value: 'Black', image: `${IMG}/shoulder-black.jpg`, price: '4200.00', listPrice: '4800.00', stock: 3 },
      ],
      price: '4200.00',
      listPrice: '4800.00',
    },
    {
      id: 'prod_shoulder_lina',
      title: 'Lina chain shoulder bag',
      slug: 'lina-chain-shoulder-bag',
      category: 'Shoulder bags',
      categorySlug: 'shoulder-bags',
      brand: 'Tasnim Atelier',
      brandSlug: 'tasnim-atelier',
      imageUrl: `${IMG}/shoulder-black.jpg`,
      featured: false,
      shortDescription: 'Black leather with a slim gold chain — evening, but not fussy.',
      descriptionHtml:
        '<p>A compact shoulder bag in black leather with a slim gold-tone chain and a magnetic closure. Fits a phone, cardholder and lipstick without a struggle.</p>',
      specifications: [
        { label: 'Material', value: 'Smooth leather' },
        { label: 'Dimensions', value: '22 × 14 × 6 cm' },
        { label: 'Origin', value: 'Imported' },
      ],
      colours: [
        { value: 'Black', image: `${IMG}/shoulder-black.jpg`, price: '3600.00', listPrice: '3600.00', stock: 5 },
        { value: 'Cream', image: `${IMG}/sling-cream.jpg`, price: '3600.00', listPrice: '3600.00', stock: 2 },
      ],
      price: '3600.00',
      listPrice: '3600.00',
    },
    {
      id: 'prod_sling_ivy',
      title: 'Ivy leather sling',
      slug: 'ivy-leather-sling',
      category: 'Sling bags',
      categorySlug: 'sling-bags',
      brand: 'Maison Lune',
      brandSlug: 'maison-lune',
      imageUrl: `${IMG}/sling-cream.jpg`,
      featured: true,
      shortDescription: 'An ivory sling with an adjustable strap and a clean clasp.',
      descriptionHtml:
        '<p>Hands-free and light. The Ivy carries the essentials with a soft ivory finish that works with everything from denim to linen.</p>',
      specifications: [
        { label: 'Material', value: 'Textured leather' },
        { label: 'Strap', value: 'Adjustable, 60–110 cm' },
        { label: 'Origin', value: 'Imported' },
      ],
      colours: [
        { value: 'Ivory', image: `${IMG}/sling-cream.jpg`, price: '2850.00', listPrice: '3250.00', stock: 7 },
        { value: 'Cognac', image: `${IMG}/tote-cognac.jpg`, price: '2850.00', listPrice: '3250.00', stock: 0 },
      ],
      price: '2850.00',
      listPrice: '3250.00',
    },
    {
      id: 'prod_heels_elise',
      title: 'Elise slingback pump',
      slug: 'elise-slingback-pump',
      category: 'Heels',
      categorySlug: 'heels',
      brand: 'Maison Lune',
      brandSlug: 'maison-lune',
      imageUrl: `${IMG}/heels-nude.jpg`,
      featured: false,
      shortDescription: 'A pointed slingback in warm beige with a sculpted heel.',
      descriptionHtml: '<p>A slingback that stays on. Warm beige leather, sculpted 6 cm heel, elasticated back strap.</p>',
      specifications: [
        { label: 'Upper', value: 'Beige leather' },
        { label: 'Heel height', value: '6 cm' },
        { label: 'Origin', value: 'Imported' },
      ],
      sizes: ['36', '37', '38', '39'],
      price: '3400.00',
      listPrice: '3900.00',
      stock: { '36': 1, '37': 3, '38': 0, '39': 2 },
    },
    {
      id: 'prod_flats_pearl',
      title: 'Pearl woven flat',
      slug: 'pearl-woven-flat',
      category: 'Flats',
      categorySlug: 'flats',
      brand: 'Maison Lune',
      brandSlug: 'maison-lune',
      imageUrl: `${IMG}/flats-black.jpg`,
      featured: false,
      shortDescription: 'A woven black flat with a soft square toe.',
      descriptionHtml: '<p>Woven leather panels and a flexible sole — light, breathable and easy to wear through a long day.</p>',
      specifications: [
        { label: 'Upper', value: 'Woven leather' },
        { label: 'Origin', value: 'Imported' },
      ],
      sizes: ['36', '37', '38', '39', '40'],
      price: '2650.00',
      listPrice: '2650.00',
      stock: { '36': 2, '37': 4, '38': 4, '39': 3, '40': 1 },
    },
    {
      id: 'prod_sandals_maya',
      title: 'Maya flat sandal',
      slug: 'maya-flat-sandal',
      category: 'Sandals',
      categorySlug: 'sandals',
      brand: 'Tasnim Atelier',
      brandSlug: 'tasnim-atelier',
      imageUrl: `${IMG}/sandals-tan.jpg`,
      featured: false,
      shortDescription: 'Tan leather straps, no heel, all comfort.',
      descriptionHtml: '<p>A flat sandal in tan leather with soft straps and a moulded footbed for warm afternoons.</p>',
      specifications: [
        { label: 'Upper', value: 'Tan leather' },
        { label: 'Origin', value: 'Imported' },
      ],
      sizes: ['36', '37', '38', '39', '40'],
      price: '2150.00',
      listPrice: '2150.00',
      stock: { '36': 3, '37': 3, '38': 5, '39': 2, '40': 2 },
    },
    {
      id: 'prod_tote_sana',
      title: 'Sana woven tote',
      slug: 'sana-woven-tote',
      category: 'Tote bags',
      categorySlug: 'totes',
      brand: 'Maison Lune',
      brandSlug: 'maison-lune',
      imageUrl: `${IMG}/tote-cognac.jpg`,
      featured: false,
      shortDescription: 'A softer, larger tote for days that need everything.',
      descriptionHtml: '<p>A generous tote in woven cognac leather with a wide opening and a detachable pouch.</p>',
      specifications: [
        { label: 'Material', value: 'Woven leather' },
        { label: 'Dimensions', value: '36 × 30 × 14 cm' },
        { label: 'Origin', value: 'Imported' },
      ],
      colours: [
        { value: 'Cognac', image: `${IMG}/tote-cognac.jpg`, price: '4650.00', listPrice: '4650.00', stock: 4 },
        { value: 'Black', image: `${IMG}/shoulder-black.jpg`, price: '4650.00', listPrice: '4650.00', stock: 1 },
      ],
      price: '4650.00',
      listPrice: '4650.00',
    },
    {
      id: 'prod_sling_kira',
      title: 'Kira mini sling',
      slug: 'kira-mini-sling',
      category: 'Sling bags',
      categorySlug: 'sling-bags',
      brand: 'Tasnim Atelier',
      brandSlug: 'tasnim-atelier',
      imageUrl: `${IMG}/sling-cream.jpg`,
      featured: false,
      shortDescription: 'A small ivory sling for the essentials only.',
      descriptionHtml: '<p>The smallest bag we make: phone, cards, keys. Ivory leather with a slim strap.</p>',
      specifications: [
        { label: 'Material', value: 'Leather' },
        { label: 'Dimensions', value: '18 × 12 × 5 cm' },
        { label: 'Origin', value: 'Imported' },
      ],
      colours: [
        { value: 'Ivory', image: `${IMG}/sling-cream.jpg`, price: '2250.00', listPrice: '2650.00', stock: 5 },
      ],
      price: '2250.00',
      listPrice: '2650.00',
    },
    {
      id: 'prod_shoulder_vera',
      title: 'Vera crescent shoulder bag',
      slug: 'vera-crescent-shoulder-bag',
      category: 'Shoulder bags',
      categorySlug: 'shoulder-bags',
      brand: 'Maison Lune',
      brandSlug: 'maison-lune',
      imageUrl: `${IMG}/shoulder-black.jpg`,
      featured: false,
      shortDescription: 'A crescent silhouette in black leather, sold out for now.',
      descriptionHtml: '<p>A curved shoulder bag in soft black leather. Currently sold out — join the wishlist to be notified when it returns.</p>',
      specifications: [
        { label: 'Material', value: 'Soft leather' },
        { label: 'Origin', value: 'Imported' },
      ],
      colours: [
        { value: 'Black', image: `${IMG}/shoulder-black.jpg`, price: '3950.00', listPrice: '3950.00', stock: 0 },
      ],
      price: '3950.00',
      listPrice: '3950.00',
    },
  ];

  return base.map((product, index) => {
    const variants = [];
    if (product.sizes) {
      for (const size of product.sizes) {
        variants.push(
          variant({
            id: `${product.id}_si_${size}`,
            sku: `${product.slug.toUpperCase().replace(/-/g, '')}-${size}`,
            title: `${product.title} — ${size}`,
            price: product.price,
            listPrice: product.listPrice,
            attributes: [attribute('Size', size, `size_${size}`)],
            available: product.stock?.[size] ?? 0,
            imageUrl: product.imageUrl,
          }),
        );
      }
    } else if (product.colours) {
      for (const colour of product.colours) {
        variants.push(
          variant({
            id: `${product.id}_si_${colour.value.toLowerCase()}`,
            sku: `${product.slug.toUpperCase().replace(/-/g, '')}-${colour.value.slice(0, 3).toUpperCase()}`,
            title: `${product.title} — ${colour.value}`,
            price: colour.price,
            listPrice: colour.listPrice,
            attributes: [attribute('Colour', colour.value, `colour_${colour.value.toLowerCase()}`)],
            available: colour.stock,
            imageUrl: colour.image,
          }),
        );
      }
    }

    const inStock = variants.some((entry) => entry.inStock);
    const priceFrom = variants
      .map((entry) => Number(entry.price))
      .reduce((min, value) => Math.min(min, value), Number.POSITIVE_INFINITY);

    return {
      id: product.id,
      title: product.title,
      slug: product.slug,
      category: product.category,
      categorySlug: product.categorySlug,
      brand: product.brand,
      brandSlug: product.brandSlug,
      featured: product.featured,
      imageUrl: product.imageUrl,
      images: variants
        .map((entry) => entry.imageUrl)
        .filter((url, position, all) => url && all.indexOf(url) === position)
        .map((url, position) => ({ url, alt: product.title, position })),
      shortDescription: product.shortDescription,
      descriptionHtml: product.descriptionHtml,
      specifications: product.specifications,
      variants,
      inStock,
      priceFrom: Number.isFinite(priceFrom) ? priceFrom.toFixed(2) : null,
      createdAt: new Date(Date.UTC(2026, 0, 20 - index)).toISOString(),
      seo: {
        title: `${product.title} · Tasnim`,
        description: product.shortDescription,
      },
      tags: [product.category, product.brand],
    };
  });
}

export const products = buildProducts();

export const reviews = {
  prod_heels_aria: [
    {
      id: 'rev_1',
      rating: 5,
      title: 'Beautiful and comfortable',
      body: 'Wore these through a wedding and my feet were fine at midnight. The nude shade goes with everything.',
      authorName: 'Nusrat J.',
      verifiedPurchase: true,
      createdAt: '2026-11-02T09:12:00.000Z',
    },
    {
      id: 'rev_2',
      rating: 4,
      title: 'Elegant shape',
      body: 'Lovely finish and true to size. Delivery to Dhaka took one day.',
      authorName: 'Farhana A.',
      verifiedPurchase: true,
      createdAt: '2026-11-18T14:40:00.000Z',
    },
  ],
  prod_tote_noor: [
    {
      id: 'rev_3',
      rating: 5,
      title: 'Beautiful leather',
      body: 'Smells like proper leather, holds its shape and fits my laptop. Worth it.',
      authorName: 'Sadia R.',
      verifiedPurchase: true,
      createdAt: '2026-10-21T06:05:00.000Z',
    },
  ],
};

export const pages = [
  {
    id: 'page_about',
    slug: 'about-us',
    title: 'Our story',
    seoTitle: 'Our story · Tasnim',
    seoDescription: 'How Tasnim curates shoes and bags for Bangladesh.',
    content:
      '<p>Tasnim began with a simple frustration: it was easier to find beautiful shoes and bags abroad than at home. We import a small, deliberate edit of women&rsquo;s footwear and handbags and bring them to Bangladesh at prices that make sense.</p><h2>How we choose</h2><p>Every piece has to earn its place. We look at leather quality, stitching, hardware and how a shape sits when worn — not just how it photographs. If it would not survive a Dhaka monsoon or a long walk, it does not make the collection.</p><h2>How we deliver</h2><p>Orders are delivered nationwide with cash on delivery. Our team confirms each order by phone before dispatch, and you can track your order from the website at any time.</p>',
    publishedAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-11-01T00:00:00.000Z',
  },
  {
    id: 'page_shipping',
    slug: 'shipping-policy',
    title: 'Shipping policy',
    seoTitle: 'Shipping policy · Tasnim',
    seoDescription: 'Delivery charges, timelines and coverage across Bangladesh.',
    content:
      '<p>We deliver across Bangladesh using our own courier arrangements. Delivery charges are calculated at checkout and confirmed before you place the order.</p><h2>Timelines</h2><ul><li>Inside Dhaka: usually 1 day</li><li>Outside Dhaka: usually 2–3 days</li><li>Preorder items: usually 15–25 days, confirmed by our team</li></ul><h2>Cash on delivery</h2><p>Cash on delivery is available nationwide. Orders are confirmed by phone before dispatch.</p>',
    publishedAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-11-01T00:00:00.000Z',
  },
  {
    id: 'page_returns',
    slug: 'return-and-exchange',
    title: 'Returns & exchange',
    seoTitle: 'Returns & exchange · Tasnim',
    seoDescription: 'How to request a return or exchange.',
    content:
      '<p>If something is not right, contact us and we will review your request under our returns policy. Exchange requests are accepted within 7 days of delivery, subject to stock availability.</p><h2>Conditions</h2><ul><li>Items must be unworn and in their original packaging</li><li>Footwear should be tried indoors only</li><li>Sale items may be excluded from exchange</li></ul><p>Message or call our team with your order code and we will guide you through the process.</p>',
    publishedAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-11-01T00:00:00.000Z',
  },
  {
    id: 'page_privacy',
    slug: 'privacy-policy',
    title: 'Privacy policy',
    seoTitle: 'Privacy policy · Tasnim',
    seoDescription: 'What we collect, why, and the choices you have.',
    content:
      '<p>We collect only what we need to process and deliver your order: your name, phone number and delivery address, plus order details. Payment is collected in cash on delivery, so we never store card or mobile-wallet credentials.</p><h2>Analytics</h2><p>Optional analytics are loaded only if you consent. You can decline and still use the entire store.</p><h2>Your choices</h2><p>Write to us to request a copy of your data or to have your account closed.</p>',
    publishedAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-11-01T00:00:00.000Z',
  },
  {
    id: 'page_terms',
    slug: 'terms-and-conditions',
    title: 'Terms & conditions',
    seoTitle: 'Terms & conditions · Tasnim',
    seoDescription: 'The terms that apply when you shop with Tasnim.',
    content:
      '<p>By placing an order you agree to these terms. Prices, availability and delivery charges are confirmed at checkout. Orders are confirmed by phone before dispatch, and cash on delivery is the only payment method at launch.</p><h2>Product information</h2><p>We describe products as accurately as we can. Slight variation in colour and finish is normal for leather goods.</p>',
    publishedAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-11-01T00:00:00.000Z',
  },
  {
    id: 'page_contact',
    slug: 'contact',
    title: 'Contact us',
    seoTitle: 'Contact us · Tasnim',
    seoDescription: 'Talk to the Tasnim team about fit, orders or returns.',
    content:
      '<p>Our team is available Saturday to Thursday, 10am–8pm.</p><ul><li>Phone / WhatsApp: 01700-000000</li><li>Email: hello@tasnim.example</li></ul><p>For order questions, include your order code so we can help faster.</p>',
    publishedAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-11-01T00:00:00.000Z',
  },
];

export const banners = [
  {
    id: 'ban_hero_1',
    title: 'The art of elegance',
    description:
      'New season shoes and bags, chosen for the way you actually live — delivered across Bangladesh with cash on delivery.',
    imageUrl: '/images/hero-editorial.jpg',
    mobileImageUrl: '/images/hero-editorial.jpg',
    altText: 'A cognac leather handbag held by a model in a cream dress',
    ctaText: 'Shop the collection',
    ctaUrl: '/products',
    placement: 'HOME_HERO',
    sortOrder: 1,
  },
  {
    id: 'ban_promo_1',
    title: 'Imported with intention',
    description:
      'Leather that holds its shape, hardware that does not tarnish and shapes you will still be wearing in five years.',
    imageUrl: '/images/editorial-atelier.jpg',
    altText: 'Three leather handbags on a linen surface',
    ctaText: 'Read our story',
    ctaUrl: '/about',
    placement: 'HOME_PROMO',
    sortOrder: 1,
  },
];

export const districts = [
  { name: 'Bagerhat', division: 'Khulna' },
  { name: 'Bandarban', division: 'Chattogram' },
  { name: 'Barguna', division: 'Barishal' },
  { name: 'Barishal', division: 'Barishal' },
  { name: 'Bhola', division: 'Barishal' },
  { name: 'Bogura', division: 'Rajshahi' },
  { name: 'Brahmanbaria', division: 'Chattogram' },
  { name: 'Chandpur', division: 'Chattogram' },
  { name: 'Chattogram', division: 'Chattogram' },
  { name: 'Chuadanga', division: 'Khulna' },
  { name: 'Coxs Bazar', division: 'Chattogram' },
  { name: 'Cumilla', division: 'Chattogram' },
  { name: 'Dhaka', division: 'Dhaka' },
  { name: 'Dinajpur', division: 'Rangpur' },
  { name: 'Faridpur', division: 'Dhaka' },
  { name: 'Feni', division: 'Chattogram' },
  { name: 'Gazipur', division: 'Dhaka' },
  { name: 'Gopalganj', division: 'Dhaka' },
  { name: 'Jamalpur', division: 'Mymensingh' },
  { name: 'Jessore', division: 'Khulna' },
  { name: 'Jhalokati', division: 'Barishal' },
  { name: 'Jhenaidah', division: 'Khulna' },
  { name: 'Khulna', division: 'Khulna' },
  { name: 'Kishoreganj', division: 'Dhaka' },
  { name: 'Kurigram', division: 'Rangpur' },
  { name: 'Kushtia', division: 'Khulna' },
  { name: 'Lakshmipur', division: 'Chattogram' },
  { name: 'Madaripur', division: 'Dhaka' },
  { name: 'Magura', division: 'Khulna' },
  { name: 'Manikganj', division: 'Dhaka' },
  { name: 'Meherpur', division: 'Khulna' },
  { name: 'Moulvibazar', division: 'Sylhet' },
  { name: 'Munshiganj', division: 'Dhaka' },
  { name: 'Mymensingh', division: 'Mymensingh' },
  { name: 'Naogaon', division: 'Rajshahi' },
  { name: 'Narail', division: 'Khulna' },
  { name: 'Narayanganj', division: 'Dhaka' },
  { name: 'Narsingdi', division: 'Dhaka' },
  { name: 'Natore', division: 'Rajshahi' },
  { name: 'Netrokona', division: 'Mymensingh' },
  { name: 'Nilphamari', division: 'Rangpur' },
  { name: 'Noakhali', division: 'Chattogram' },
  { name: 'Pabna', division: 'Rajshahi' },
  { name: 'Panchagarh', division: 'Rangpur' },
  { name: 'Patuakhali', division: 'Barishal' },
  { name: 'Pirojpur', division: 'Barishal' },
  { name: 'Rajbari', division: 'Dhaka' },
  { name: 'Rajshahi', division: 'Rajshahi' },
  { name: 'Rangamati', division: 'Chattogram' },
  { name: 'Rangpur', division: 'Rangpur' },
  { name: 'Satkhira', division: 'Khulna' },
  { name: 'Shariatpur', division: 'Dhaka' },
  { name: 'Sherpur', division: 'Mymensingh' },
  { name: 'Sirajganj', division: 'Rajshahi' },
  { name: 'Sunamganj', division: 'Sylhet' },
  { name: 'Sylhet', division: 'Sylhet' },
  { name: 'Tangail', division: 'Dhaka' },
  { name: 'Thakurgaon', division: 'Rangpur' },
];

export const upazilas = {
  Dhaka: ['Dhamrai', 'Dohar', 'Keraniganj', 'Nawabganj', 'Savar', 'Dhaka Metro'],
  Bogura: ['Bogura Sadar', 'Sherpur', 'Shibganj', 'Gabtali', 'Sariakandi'],
  Chattogram: ['Chattogram Sadar', 'Hathazari', 'Mirsharai', 'Patiya', 'Sitakunda'],
  Sylhet: ['Sylhet Sadar', 'Beanibazar', 'Golapganj', 'Zakiganj'],
  Khulna: ['Khulna Sadar', 'Batiaghata', 'Dumuria', 'Rupsha'],
  Gazipur: ['Gazipur Sadar', 'Kaliakair', 'Kapasia', 'Sreepur'],
  Narayanganj: ['Narayanganj Sadar', 'Araihazar', 'Rupganj', 'Sonargaon'],
  Rajshahi: ['Boalia', 'Motihar', 'Paba', 'Godagari'],
};
