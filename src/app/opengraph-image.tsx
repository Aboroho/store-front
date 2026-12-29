import { ImageResponse } from 'next/og';
import { BRAND } from '@/config/brand';

export const alt = `${BRAND.name} — ${BRAND.tagline}`;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

/** Static brand card for shares. No product imagery so it stays cacheable and tiny. */
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          backgroundColor: '#FAF8F5',
          padding: '80px',
          fontFamily: 'serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{ width: 56, height: 1, backgroundColor: '#641C32' }} />
          <div
            style={{
              fontSize: 22,
              letterSpacing: 8,
              textTransform: 'uppercase',
              color: '#641C32',
            }}
          >
            {BRAND.name}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ fontSize: 92, lineHeight: 1.05, color: '#292326', maxWidth: 900 }}>
            {BRAND.tagline}
          </div>
          <div style={{ marginTop: 28, fontSize: 26, color: '#777078', letterSpacing: 1 }}>
            Women&rsquo;s shoes &amp; bags · Dhaka, Bangladesh
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ fontSize: 22, color: '#777078' }}>Cash on delivery nationwide</div>
          <div style={{ fontSize: 22, color: '#641C32', letterSpacing: 4 }}>TASNIM</div>
        </div>
      </div>
    ),
    size,
  );
}
