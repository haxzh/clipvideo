import { ImageResponse } from 'next/og';

export const runtime = 'edge';
export const alt = 'Cutline — Long video. Clean cuts.';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '72px',
          background: 'radial-gradient(circle at 80% 20%, rgba(109,93,251,0.18), transparent 50%), radial-gradient(circle at 15% 80%, rgba(45,226,197,0.16), transparent 50%), #0A0F1E',
          color: '#F4F7FF',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', fontSize: 32, fontWeight: 800 }}>
          <div
            style={{
              width: 50,
              height: 50,
              borderRadius: 14,
              background: '#2DE2C5',
              color: '#0A0F1E',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 900,
            }}
          >
            ✂
          </div>
          <span>cutline</span>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div style={{ fontSize: 74, fontWeight: 800, lineHeight: 1.05, letterSpacing: '-0.03em' }}>
            Long video. <span style={{ color: '#2DE2C5' }}>Clean cuts.</span>
          </div>
          <div style={{ fontSize: 30, color: '#A9B4D0' }}>
            Split long videos into Reels, Shorts & WhatsApp Status locally in your browser.
          </div>
        </div>

        <div style={{ display: 'flex', gap: '24px', fontSize: 22, color: '#2DE2C5', fontWeight: 600 }}>
          <span>Your video never leaves your device</span>
          <span style={{ color: '#6F7A99' }}>•</span>
          <span>Zero uploads</span>
          <span style={{ color: '#6F7A99' }}>•</span>
          <span style={{ color: '#E8C468' }}>Works offline</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
