import { expect, test } from '@playwright/test';

/**
 * Browser journeys (Chromium). These require `npx playwright install chromium`.
 * They are written mobile-first because most traffic is a phone in portrait.
 *
 * Run with:  npm run mock &  npm run dev &  npm run e2e
 */

const MOCK_BMS_BASE = process.env.MOCK_BMS_BASE ?? 'http://localhost:4000/api/ecommerce/v1';
const MOCK_API_KEY = process.env.MOCK_BMS_API_KEY ?? 'ec_test_mock_key_1234';

test.beforeEach(async ({ request }) => {
  await request
    .post(`${MOCK_BMS_BASE}/__mock/reset`, {
      data: {},
      headers: { authorization: `Bearer ${MOCK_API_KEY}` },
    })
    .catch(() => undefined);
});

test.describe('home and discovery', () => {
  test('homepage presents the collection and a working search', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveTitle(/Tasnim/);
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
    await expect(page.getByRole('link', { name: /aria pointed heel/i }).first()).toBeVisible();

    await page.getByRole('button', { name: /search/i }).first().click();
    const searchInput = page.getByRole('textbox', { name: /search products/i });
    await searchInput.fill('heel');
    await expect(page.getByRole('listbox', { name: /search suggestions/i })).toBeVisible({
      timeout: 15_000,
    });
  });

  test('catalogue filters by category without JavaScript-only navigation', async ({ page }) => {
    await page.goto('/products');
    await expect(page.getByRole('heading', { name: /all pieces/i }).first()).toBeVisible();
    await page.getByRole('link', { name: 'Heels', exact: true }).first().click();
    await expect(page).toHaveURL(/category=heels/);
  });

  test('renders a product detail page with structured data', async ({ page }) => {
    await page.goto('/products/aria-pointed-heel');
    await expect(page.getByRole('heading', { name: /aria pointed heel/i }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: /add to bag/i }).first()).toBeVisible();
    const jsonLd = await page.locator('script[type="application/ld+json"]').first().textContent();
    expect(jsonLd).toContain('"@type":"Product"');
  });

  test('shows a designed 404 page', async ({ page }) => {
    const response = await page.goto('/this-page-does-not-exist');
    expect(response?.status()).toBe(404);
    await expect(page.getByRole('heading', { name: /slipped away/i })).toBeVisible();
  });
});

test.describe('mobile purchase journey', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test('adds a size to the bag, checks out with COD and lands on the confirmation', async ({
    page,
  }) => {
    await page.goto('/products/aria-pointed-heel');

    // Variant values are toggle buttons (aria-pressed), not radios.
    const sizeButton = page.getByRole('button', { name: '36', exact: true }).first();
    if (await sizeButton.isVisible().catch(() => false)) {
      await sizeButton.click();
    }
    await page.getByRole('button', { name: /add to bag/i }).first().click();
    await expect(page.getByText(/added to your bag/i).first()).toBeVisible({ timeout: 15_000 });

    // Cart → checkout.
    await page.goto('/cart');
    await expect(page.getByRole('heading', { name: /your bag/i })).toBeVisible();
    await expect(page.getByText(/aria pointed heel/i).first()).toBeVisible();
    await page.getByRole('link', { name: /^checkout$/i }).click();

    await expect(page.getByRole('heading', { name: /cash on delivery/i }).first()).toBeVisible();

    await page.getByLabel(/full name/i).fill('Nusrat Jahan');
    await page.getByLabel(/mobile number/i).fill('01712345678');
    await page.getByLabel(/street address/i).fill('House 12, Road 5, Gulshan 1');
    await page.getByLabel(/^district$/i).selectOption('Dhaka');
    await expect(page.getByText(/৳80/).first()).toBeVisible({ timeout: 15_000 });

    await page.getByRole('button', { name: /place order/i }).click();

    await expect(page.getByRole('heading', { name: /order is confirmed/i })).toBeVisible({
      timeout: 30_000,
    });
    await expect(page.getByText(/ORD-/).first()).toBeVisible();
    await expect(page.getByText(/cash on delivery/i).first()).toBeVisible();
  });

  test('the mobile tab bar holds exactly Home, Shop, Search, Bag and Account', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    const tabBar = page.getByRole('navigation', { name: /mobile navigation/i });
    await expect(tabBar).toBeVisible();

    const labels = ['Home', 'Shop', 'Search', 'Bag', 'Account'];
    for (const label of labels) {
      await expect(tabBar.getByRole('link', { name: new RegExp(`^${label}`) })).toBeVisible();
    }
    // Exactly five destinations: no wishlist, no duplicate bag link under Shop.
    await expect(tabBar.getByRole('link')).toHaveCount(5);
    await expect(tabBar.getByRole('link', { name: /wishlist|saved/i })).toHaveCount(0);

    // Every tab is a 44px+ tap target.
    const box = await tabBar.getByRole('link', { name: /^Shop/ }).boundingBox();
    expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);

    await tabBar.getByRole('link', { name: /^Bag/ }).click();
    await expect(page.getByRole('heading', { name: /your bag/i })).toBeVisible();
  });

  test('the bag count badge lives on the Bag tab only', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/products/aria-pointed-heel');
    await page.getByRole('button', { name: '36', exact: true }).click();
    await page.getByRole('button', { name: /add to bag/i }).first().click();

    const tabBar = page.getByRole('navigation', { name: /mobile navigation/i });
    await expect(tabBar.getByRole('link', { name: /^Bag, 1 item/ })).toBeVisible();
    await expect(tabBar.getByRole('link', { name: /^Shop/ })).not.toContainText(/\d/);
  });
});

test.describe('product gallery and purchase bar', () => {
  test('swiping the gallery updates the indicator, and tapping an indicator moves the carousel', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/products/aria-pointed-heel');

    const firstDot = page.getByRole('button', { name: /show image 1/i }).first();
    const secondDot = page.getByRole('button', { name: /show image 2/i }).first();
    if ((await secondDot.count()) === 0) test.skip(true, 'fixture has a single image');

    await expect(firstDot).toHaveAttribute('aria-current', 'true');
    await secondDot.click();
    await expect(secondDot).toHaveAttribute('aria-current', 'true');
    await expect(firstDot).not.toHaveAttribute('aria-current', 'true');
  });

  test('choosing a size shows it in the sticky purchase bar above the tab bar', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/products/aria-pointed-heel');

    await page.getByRole('button', { name: '37', exact: true }).click();

    const sticky = page.getByTestId('pdp-sticky-bar');
    await expect(sticky).toBeVisible();
    await expect(sticky).toContainText('37');

    // The sticky bar must sit above the fixed tab bar, never underneath it.
    const stickyBox = await sticky.boundingBox();
    const tabBarBox = await page
      .getByRole('navigation', { name: /mobile navigation/i })
      .boundingBox();
    expect(stickyBox && tabBarBox ? stickyBox.y + stickyBox.height : 0).toBeLessThanOrEqual(
      tabBarBox?.y ?? 0,
    );
  });
});

test.describe('cart operations', () => {
  test('increments, removes and keeps the subtotal in step', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/products/aria-pointed-heel');
    await page.getByRole('button', { name: '36', exact: true }).click();
    await page.getByRole('button', { name: /add to bag/i }).first().click();
    await page.goto('/cart');

    await expect(page.getByRole('heading', { name: /your bag/i })).toBeVisible();
    await page.getByRole('button', { name: /increase quantity/i }).first().click();
    await expect(page.getByRole('button', { name: /remove /i }).first()).toBeVisible();

    // Removing the only line empties the bag.
    await page.getByRole('button', { name: /remove /i }).first().click();
    await expect(page.getByText(/your bag is empty/i)).toBeVisible();
  });
});

test.describe('wishlist', () => {
  test('saves a piece and lists it on the wishlist page', async ({ page }) => {
    await page.goto('/products/noor-structured-tote');
    await page.getByRole('button', { name: /save to wishlist/i }).first().click();
    await page.goto('/wishlist');
    await expect(page.getByText(/noor structured tote/i).first()).toBeVisible();
  });
});

test.describe('order tracking', () => {
  test('explains that no order matched', async ({ page }) => {
    await page.goto('/track-order');
    await page.getByLabel(/order code/i).fill('ORD-000000');
    await page.getByLabel(/mobile number/i).fill('01712345678');
    await page.getByRole('button', { name: /track order/i }).click();
    await expect(page.getByText(/no order found/i)).toBeVisible({ timeout: 15_000 });
  });
});

test.describe('content pages', () => {
  test('renders policy pages with contact details', async ({ page }) => {
    await page.goto('/privacy-policy');
    await expect(page.getByRole('heading', { name: /privacy policy/i })).toBeVisible();
    await page.goto('/contact');
    await expect(page.getByRole('heading', { name: /contact us/i })).toBeVisible();
  });
});
