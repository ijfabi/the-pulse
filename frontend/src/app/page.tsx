'use client';

import dynamic from 'next/dynamic';
import { useFlightStream } from '../hooks/useFlightStream';
import { LiveStats } from '../components/LiveStats';

const FlightMap = dynamic(
  () => import('../components/FlightMap').then((m) => m.FlightMap),
  {
    ssr:     false,
    loading: () => <MapSkeleton />,
  },
);

function MapSkeleton() {
  return (
    <div
      style={{
        width:          '100%',
        aspectRatio:    '2 / 1',
        background:     'radial-gradient(ellipse at 50% 50%, #0d1f2d 0%, #050c14 100%)',
        borderRadius:   14,
        border:         '1px solid #1a3550',
        display:        'flex',
        flexDirection:  'column',
        alignItems:     'center',
        justifyContent: 'center',
        gap:            12,
      }}
    >
      <div
        style={{
          width:          40,
          height:         40,
          border:         '2px solid #00e5a0',
          borderTopColor: 'transparent',
          borderRadius:   '50%',
          animation:      'spin 1s linear infinite',
        }}
      />
      <div style={{ color: '#2a5f7a', fontFamily: 'monospace', fontSize: 12 }}>
        Loading map data...
      </div>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

export default function HomePage() {
  const { snapshot, isConnected, error, isDemo } = useFlightStream();

  return (
    <main
      style={{
        minHeight:  '100vh',
        background: '#050c14',
        color:      '#e0f0ff',
        padding:    '24px 28px 40px',
        maxWidth:   1380,
        margin:     '0 auto',
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      }}
    >
      <LiveStats snapshot={snapshot} isConnected={isConnected} error={error} isDemo={isDemo} />

      <div style={{ marginTop: 20 }}>
        <FlightMap flights={snapshot?.flights ?? []} />
      </div>

      <div
        style={{
          marginTop:     18,
          padding:       '12px 18px',
          background:    'rgba(0, 229, 160, 0.02)',
          border:        '1px solid #1a3550',
          borderRadius:  10,
          display:       'flex',
          gap:           20,
          flexWrap:      'wrap',
          fontSize:      11,
          color:         '#3a6070',
          fontFamily:    'monospace',
          letterSpacing: '0.03em',
        }}
      >
        <span>EventBridge (1 min)</span>
        <span>→</span>
        <span>Lambda (Node.js 20)</span>
        <span>→</span>
        <span>VATSIM Data Feed</span>
        <span>→</span>
        <span>DynamoDB</span>
        <span>→</span>
        <span>AppSync WebSocket</span>
        <span>→</span>
        <span>Next.js</span>
        <span style={{ marginLeft: 'auto', color: '#00e5a0', opacity: 0.5 }}>
          AWS Free Tier
        </span>
      </div>
    </main>
  );
}
