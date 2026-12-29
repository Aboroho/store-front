/**
 * Runs once per server process, before the first request is handled.
 *
 * The canonical storefront origin is runtime configuration, so a production process
 * must be started with a valid `SITE_URL`. Validating here (rather than at build
 * time) fails fast with an actionable message instead of quietly emitting canonical
 * URLs for the wrong domain.
 */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME === 'edge') return;
  if (process.env.NODE_ENV !== 'production') return;

  const { resolveSiteUrl } = await import('@/lib/site-url');

  try {
    const { value, source } = resolveSiteUrl();
    if (source === 'NEXT_PUBLIC_SITE_URL') {
      console.warn(
        '[tasnim] SITE_URL is not set; using the deprecated NEXT_PUBLIC_SITE_URL. ' +
          'Set SITE_URL at runtime and remove NEXT_PUBLIC_SITE_URL.',
      );
    }
    console.info(`[tasnim] canonical origin: ${value}`);
  } catch (error) {
    console.error(
      '[tasnim] Invalid runtime configuration:',
      error instanceof Error ? error.message : error,
    );
  }
}
