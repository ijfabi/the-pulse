'use client';

import { useState } from 'react';
import {
  ComposableMap,
  Geographies,
  Geography,
  Marker,
  ZoomableGroup,
} from 'react-simple-maps';
import type { FlightState } from '../hooks/useFlightStream';

const GEO_URL = 'https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json';

const DEFAULT_CENTER: [number, number] = [0, 20];
const DEFAULT_ZOOM = 1;
const MIN_ZOOM = 1;
const MAX_ZOOM = 12;

interface TooltipData {
  x: number;
  y: number;
  flight: FlightState;
}

interface FlightMapProps {
  flights: FlightState[];
}

function altitudeToColour(altitudeMetres: number): string {
  const km = altitudeMetres / 1000;
  if (km > 10) return '#00e5ff';
  if (km > 5)  return '#00e5a0';
  return '#7cfc00';
}

const msToKts = (ms: number) => Math.round(ms * 1.944);
const mToFt   = (m: number)  => Math.round(m * 3.281);

export function FlightMap({ flights }: FlightMapProps) {
  const [zoom,    setZoom]    = useState(DEFAULT_ZOOM);
  const [center,  setCenter]  = useState<[number, number]>(DEFAULT_CENTER);
  const [tooltip, setTooltip] = useState<TooltipData | null>(null);

  const validFlights = flights.filter(
    (f) =>
      f.longitude != null && f.latitude != null &&
      f.longitude >= -180  && f.longitude <= 180 &&
      f.latitude  >= -90   && f.latitude  <= 90,
  );

  // Keep dot size visually consistent regardless of zoom level
  const dotRadius  = Math.max(0.8, 1.8 / zoom);
  const haloRadius = Math.max(1.6, 4.0 / zoom);

  const zoomIn  = () => setZoom((z) => Math.min(z * 2, MAX_ZOOM));
  const zoomOut = () => setZoom((z) => Math.max(z / 2, MIN_ZOOM));
  const reset   = () => { setZoom(DEFAULT_ZOOM); setCenter(DEFAULT_CENTER); };

  return (
    <div style={{ position: 'relative' }}>
      <div
        style={{
          width:        '100%',
          aspectRatio:  '2 / 1',
          background:   'radial-gradient(ellipse at 50% 50%, #0d1f2d 0%, #050c14 100%)',
          borderRadius: 14,
          overflow:     'hidden',
          border:       '1px solid #1a3550',
          boxShadow:    '0 0 60px rgba(0, 229, 160, 0.04), inset 0 0 80px rgba(0,0,0,0.4)',
          cursor:       'grab',
          userSelect:   'none',
        }}
        onMouseLeave={() => setTooltip(null)}
      >
        {/* Scanline overlay */}
        <div
          style={{
            position:        'absolute',
            inset:           0,
            backgroundImage: 'repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(0,0,0,0.03) 2px, rgba(0,0,0,0.03) 4px)',
            pointerEvents:   'none',
            zIndex:          1,
          }}
        />

        <ComposableMap
          projection="geoNaturalEarth1"
          style={{ width: '100%', height: '100%' }}
        >
          <ZoomableGroup
            zoom={zoom}
            center={center}
            minZoom={MIN_ZOOM}
            maxZoom={MAX_ZOOM}
            onMoveEnd={({ zoom: z, coordinates }) => {
              setZoom(z);
              setCenter(coordinates as [number, number]);
            }}
          >
            <Geographies geography={GEO_URL}>
              {({ geographies }) =>
                geographies.map((geo) => (
                  <Geography
                    key={geo.rsmKey}
                    geography={geo}
                    fill="#0e2233"
                    stroke="#162d42"
                    strokeWidth={0.4}
                    style={{
                      default: { outline: 'none' },
                      hover:   { outline: 'none', fill: '#112a3e' },
                      pressed: { outline: 'none' },
                    }}
                  />
                ))
              }
            </Geographies>

            {validFlights.map((flight) => {
              const colour = altitudeToColour(flight.altitude);
              return (
                <Marker
                  key={flight.icao24}
                  coordinates={[flight.longitude, flight.latitude]}
                  onMouseEnter={(e: any) =>
                    setTooltip({ x: e.clientX, y: e.clientY, flight })
                  }
                  onMouseLeave={() => setTooltip(null)}
                >
                  <circle r={haloRadius} fill="none" stroke={colour} strokeWidth={0.5} opacity={0.25} />
                  <circle
                    r={dotRadius}
                    fill={colour}
                    opacity={0.9}
                    style={{ filter: `drop-shadow(0 0 2px ${colour})` }}
                  />
                </Marker>
              );
            })}
          </ZoomableGroup>
        </ComposableMap>

        {/* Zoom controls */}
        <div
          style={{
            position:      'absolute',
            top:           14,
            right:         14,
            zIndex:        10,
            display:       'flex',
            flexDirection: 'column',
            gap:           4,
          }}
        >
          {[
            { label: '+', action: zoomIn,  disabled: zoom >= MAX_ZOOM },
            { label: '-', action: zoomOut, disabled: zoom <= MIN_ZOOM },
          ].map(({ label, action, disabled }) => (
            <button
              key={label}
              onClick={action}
              disabled={disabled}
              style={{
                width:           32,
                height:          32,
                background:      disabled ? 'rgba(10, 25, 40, 0.6)' : 'rgba(10, 25, 40, 0.85)',
                border:          '1px solid #1a3550',
                borderRadius:    6,
                color:           disabled ? '#2a4a5a' : '#7cb9e8',
                fontSize:        18,
                lineHeight:      1,
                cursor:          disabled ? 'default' : 'pointer',
                display:         'flex',
                alignItems:      'center',
                justifyContent:  'center',
                fontFamily:      'monospace',
                transition:      'background 0.15s, color 0.15s',
              }}
            >
              {label}
            </button>
          ))}
          {zoom > DEFAULT_ZOOM && (
            <button
              onClick={reset}
              style={{
                width:          32,
                height:         32,
                background:     'rgba(10, 25, 40, 0.85)',
                border:         '1px solid #1a3550',
                borderRadius:   6,
                color:          '#7cb9e8',
                fontSize:       10,
                cursor:         'pointer',
                display:        'flex',
                alignItems:     'center',
                justifyContent: 'center',
                fontFamily:     'monospace',
              }}
              title="Reset view"
            >
              ↺
            </button>
          )}
        </div>

        {/* Bottom-right info */}
        <div
          style={{
            position:   'absolute',
            bottom:     14,
            right:      16,
            color:      '#2a5f7a',
            fontFamily: 'monospace',
            fontSize:   11,
            zIndex:     2,
            lineHeight: 1.8,
            textAlign:  'right',
          }}
        >
          <div style={{ color: '#00e5a0', opacity: 0.6 }}>
            {validFlights.length} aircraft
          </div>
          <div>Scroll to zoom, drag to pan</div>
        </div>

        {/* Altitude legend */}
        <div
          style={{
            position:      'absolute',
            bottom:        14,
            left:          16,
            zIndex:        2,
            display:       'flex',
            flexDirection: 'column',
            gap:           4,
            fontFamily:    'monospace',
            fontSize:      10,
          }}
        >
          {[
            { colour: '#00e5ff', label: '> 10,000 m' },
            { colour: '#00e5a0', label: '5,000 – 10,000 m' },
            { colour: '#7cfc00', label: '< 5,000 m' },
          ].map(({ colour, label }) => (
            <div key={label} style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#3a6a7a' }}>
              <div style={{ width: 8, height: 8, borderRadius: '50%', background: colour, opacity: 0.8 }} />
              {label}
            </div>
          ))}
        </div>
      </div>

      {/* Tooltip */}
      {tooltip && (
        <div
          style={{
            position:      'fixed',
            left:          tooltip.x + 14,
            top:           tooltip.y - 10,
            zIndex:        9999,
            background:    'rgba(5, 16, 28, 0.95)',
            border:        '1px solid #1a3550',
            borderRadius:  8,
            padding:       '8px 12px',
            color:         '#e0f0ff',
            fontFamily:    'monospace',
            fontSize:      12,
            lineHeight:    1.7,
            pointerEvents: 'none',
            boxShadow:     '0 4px 20px rgba(0,0,0,0.5)',
          }}
        >
          <div style={{ color: '#00e5a0', fontWeight: 700, marginBottom: 2 }}>
            {tooltip.flight.callsign || tooltip.flight.icao24.toUpperCase()}
          </div>
          <div style={{ color: '#6b8fa8' }}>{tooltip.flight.originCountry}</div>
          <div>Altitude: {mToFt(tooltip.flight.altitude).toLocaleString()} ft</div>
          <div>Speed: {msToKts(tooltip.flight.velocity)} kts</div>
          <div>Heading: {tooltip.flight.heading}°</div>
        </div>
      )}
    </div>
  );
}
