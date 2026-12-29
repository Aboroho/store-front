import { NextResponse } from 'next/server';
import { getHealth } from '@/lib/bms/endpoints';
import { BmsConfigurationError } from '@/lib/bms/errors';
import { getServerEnv } from '@/lib/bms/env';

export const dynamic = 'force-dynamic';

/**
 * Deployment health endpoint.
 *
 * `GET /api/health` is a cheap liveness probe used by Docker/Dokploy. Add `?deep=1`
 * to verify BMS connectivity and credential validity (used for diagnostics, never on
 * every page request).
 */
export async function GET(request: Request) {
  const deep = new URL(request.url).searchParams.get('deep') === '1';

  let configured = true;
  try {
    getServerEnv();
  } catch (error) {
    configured = false;
    if (!(error instanceof BmsConfigurationError)) throw error;
  }

  if (!configured) {
    return NextResponse.json(
      { status: 'misconfigured', checks: { environment: 'fail', bms: 'skipped' } },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  if (!deep) {
    return NextResponse.json(
      { status: 'ok', checks: { environment: 'ok' } },
      { status: 200, headers: { 'Cache-Control': 'no-store' } },
    );
  }

  try {
    const health = await getHealth();
    return NextResponse.json(
      { status: 'ok', checks: { environment: 'ok', bms: health.status } },
      { status: 200, headers: { 'Cache-Control': 'no-store' } },
    );
  } catch {
    return NextResponse.json(
      { status: 'degraded', checks: { environment: 'ok', bms: 'unreachable' } },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }
}
