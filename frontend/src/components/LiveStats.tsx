'use client';

import { useMemo } from 'react';
import type { FlightSnapshot } from '../hooks/useFlightStream';

interface StatCardProps {
  label:   string;
  value:   string | number;
  unit?:   string;
  accent?: string;
}

function StatCard({ label, value, unit, accent = '#00e5a0' }: StatCardProps) {
  return (
    <div
      style={{
        background:   'rgba(0, 229, 160, 0.04)',
        border:       '1px solid rgba(0, 229, 160, 0.12)',
        borderRadius: 10,
        padding:      '14px 18px',
        flex:         '1 1 130px',
        minWidth:     130,
        transition:   'border-color 0.3s',
      }}
    >
      <div
        style={{
          color:         '#4a7a96',
          fontSize:      10,
          fontFamily:    'monospace',
          textTransform: 'uppercase',
          letterSpacing: '0.1em',
          marginBottom:  6,
        }}
      >
        {label}
      </div>
      <div
        style={{
          color:              accent,
          fontSize:           26,
          fontWeight:         700,
          fontVariantNumeric: 'tabular-nums',
          lineHeight:         1,
        }}
      >
        {value}
        {unit && (
          <span style={{ fontSize: 13, marginLeft: 5, color: '#4a7a96', fontWeight: 400 }}>
            {unit}
          </span>
        )}
      </div>
    </div>
  );
}

interface LiveStatsProps {
  snapshot:    FlightSnapshot | null;
  isConnected: boolean;
  error:       string | null;
  isDemo?:     boolean;
}

export function LiveStats({ snapshot, isConnected, error, isDemo }: LiveStatsProps) {
  const derived = useMemo(() => {
    if (!snapshot?.flights?.length) return null;

    const flights = snapshot.flights;

    const countries = new Set(flights.map((f) => f.originCountry).filter(Boolean)).size;

    const avgAltitudeM  = flights.reduce((s, f) => s + (f.altitude ?? 0), 0) / flights.length;
    const avgAltitudeFt = Math.round((avgAltitudeM * 3.281) / 1000);

    const avgSpeedMs  = flights.reduce((s, f) => s + (f.velocity ?? 0), 0) / flights.length;
    const avgSpeedKts = Math.round(avgSpeedMs * 1.944);

    return { countries, avgAltitudeFt, avgSpeedKts };
  }, [snapshot]);

  const lastUpdated = snapshot?.timestamp
    ? new Date(snapshot.timestamp).toLocaleTimeString([], {
        hour:   '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : 'Loading';

  return (
    <div>
      <div
        style={{
          display:        'flex',
          alignItems:     'flex-start',
          justifyContent: 'space-between',
          flexWrap:       'wrap',
          gap:            12,
          marginBottom:   16,
        }}
      >
        <div>
          <h1
            style={{
              margin:        0,
              color:         '#e0f0ff',
              fontSize:      24,
              fontWeight:    800,
              letterSpacing: '-0.01em',
            }}
          >
            The Pulse
          </h1>
          <p style={{ margin: '4px 0 0', color: '#4a7a96', fontSize: 13 }}>
            Live aircraft positions via VATSIM, ingested serverlessly on AWS
          </p>
        </div>

        <div
          style={{
            display:      'flex',
            alignItems:   'center',
            gap:          8,
            fontSize:     12,
            fontFamily:   'monospace',
            color:        isConnected ? '#00e5a0' : '#ff6b6b',
            padding:      '6px 12px',
            background:   isConnected ? 'rgba(0, 229, 160, 0.08)' : 'rgba(255, 107, 107, 0.08)',
            border:       `1px solid ${isConnected ? 'rgba(0, 229, 160, 0.2)' : 'rgba(255, 107, 107, 0.2)'}`,
            borderRadius: 20,
          }}
        >
          <span
            style={{
              display:      'inline-block',
              width:        8,
              height:       8,
              borderRadius: '50%',
              background:   isConnected ? '#00e5a0' : '#ff6b6b',
              boxShadow:    isConnected ? '0 0 6px #00e5a0' : 'none',
            }}
          />
          {isDemo ? 'DEMO' : isConnected ? 'LIVE' : 'OFFLINE'}
        </div>
      </div>

      {error && (
        <div
          style={{
            padding:      '8px 14px',
            marginBottom: 12,
            background:   'rgba(255, 107, 107, 0.08)',
            border:       '1px solid rgba(255, 107, 107, 0.25)',
            borderRadius: 8,
            color:        '#ff8c8c',
            fontSize:     13,
          }}
        >
          {error}
        </div>
      )}

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <StatCard label="Aircraft Airborne" value={snapshot?.count != null ? snapshot.count.toLocaleString() : 'Loading'} />
        <StatCard label="Active Regions"    value={derived?.countries ?? 'Loading'} />
        <StatCard label="Avg Altitude"      value={derived?.avgAltitudeFt ?? 'Loading'} unit="kft" />
        <StatCard label="Avg Speed"         value={derived?.avgSpeedKts ?? 'Loading'}   unit="kts" />
        <StatCard label="Last Updated"      value={lastUpdated} accent="#7cb9e8" />
      </div>
    </div>
  );
}
