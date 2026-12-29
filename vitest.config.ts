import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

/**
 * Unit-test config. Everything tested here is pure logic (money formatting, variant
 * matching, URL building, schemas, SEO output, security helpers) so the default
 * environment is `node`; jsdom is opted into per file when DOM behaviour is needed.
 */
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      // `server-only` throws by design outside a React Server Component bundle; the
      // unit suite imports those modules directly, so point it at an empty stub.
      'server-only': fileURLToPath(new URL('./tests/stubs/server-only.ts', import.meta.url)),
    },
  },
  test: {
    include: ['tests/unit/**/*.test.{ts,tsx}'],
    // DOM behaviour opts in per file with `// @vitest-environment jsdom`.
    environment: 'node',
    reporters: 'default',
    restoreMocks: true,
    env: {
      SESSION_SECRET: 'vitest-session-secret-that-is-long-enough-1234',
      NEXT_PUBLIC_SITE_URL: 'http://localhost:3000',
      BMS_API_BASE_URL: 'http://localhost:4000/api/ecommerce/v1',
      BMS_API_KEY: 'ec_test_mock_key_1234',
    },
  },
});
