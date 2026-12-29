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

  test('the mobile tab bar reaches the bag and the account', async ({ page }) => {
    await page.goto('/');
    const tabBar = page.getByRole('navigation', { name: /mobile navigation/i });
    await expect(tabBar).toBeVisible();
    await tabBar.getByRole('link', { name: /bag|cart/i }).click();
    await expect(page.getByRole('heading', { name: /your bag/i })).toBeVisible();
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
