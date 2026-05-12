'use client';

import { Amplify } from 'aws-amplify';
import { generateClient } from 'aws-amplify/api';
import { useEffect, useRef, useState } from 'react';

export interface FlightState {
  icao24:        string;
  callsign:      string;
  originCountry: string;
  longitude:     number;
  latitude:      number;
  altitude:      number;
  velocity:      number;
  heading:       number;
}

export interface FlightSnapshot {
  pk:        string;
  timestamp: string;
  count:     number;
  flights:   FlightState[];
}

export interface FlightStreamResult {
  snapshot:    FlightSnapshot | null;
  isConnected: boolean;
  error:       string | null;
  isDemo:      boolean;
}

const DEMO_COUNTRIES = [
  'United States', 'Germany', 'United Kingdom', 'France', 'Netherlands',
  'Australia', 'Canada', 'Japan', 'Singapore', 'UAE', 'Brazil', 'Spain',
  'India', 'China', 'South Korea', 'Turkey', 'Mexico', 'Italy', 'Sweden',
];

function generateDemoFlights(count = 150): FlightState[] {
  return Array.from({ length: count }, (_, i) => ({
    icao24:        Math.random().toString(16).slice(2, 8),
    callsign:      `DM${String(i).padStart(3, '0')}`,
    originCountry: DEMO_COUNTRIES[Math.floor(Math.random() * DEMO_COUNTRIES.length)],
    longitude:     (Math.random() * 360) - 180,
    latitude:      (Math.random() * 140) - 70,
    altitude:      1000 + Math.random() * 11000,
    velocity:      150 + Math.random() * 700,
    heading:       Math.random() * 360,
  }));
}

function makeDemoSnapshot(): FlightSnapshot {
  return {
    pk:        'LATEST',
    timestamp: new Date().toISOString(),
    count:     8473,
    flights:   generateDemoFlights(150),
  };
}

const AWS_URL    = process.env.NEXT_PUBLIC_APPSYNC_URL ?? '';
const AWS_KEY    = process.env.NEXT_PUBLIC_APPSYNC_API_KEY ?? '';
const AWS_REGION = process.env.NEXT_PUBLIC_AWS_REGION ?? 'eu-west-1';

const IS_REAL_AWS =
  AWS_URL.startsWith('https://') &&
  !AWS_URL.includes('xxxxxxxxx') &&
  AWS_KEY.startsWith('da2-') &&
  !AWS_KEY.includes('xxx');

if (IS_REAL_AWS) {
  Amplify.configure({
    API: {
      GraphQL: {
        endpoint:        AWS_URL,
        region:          AWS_REGION,
        defaultAuthMode: 'apiKey',
        apiKey:          AWS_KEY,
      },
    },
  });
}

const client = IS_REAL_AWS ? generateClient() : null;

const GET_LATEST_SNAPSHOT = `
  query GetLatestSnapshot {
    getLatestSnapshot {
      pk timestamp count
      flights { icao24 callsign originCountry longitude latitude altitude velocity heading }
    }
  }
`;

const ON_FLIGHT_SNAPSHOT = `
  subscription OnFlightSnapshot {
    onFlightSnapshot {
      pk timestamp count
      flights { icao24 callsign originCountry longitude latitude altitude velocity heading }
    }
  }
`;

export function useFlightStream(): FlightStreamResult {
  const [snapshot,    setSnapshot]    = useState<FlightSnapshot | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [error,       setError]       = useState<string | null>(null);
  const [isDemo,      setIsDemo]      = useState(false);

  const subRef   = useRef<{ unsubscribe: () => void } | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    let isMounted = true;

    if (!IS_REAL_AWS || !client) {
      setSnapshot(makeDemoSnapshot());
      setIsDemo(true);
      setIsConnected(true);
      timerRef.current = setInterval(() => {
        if (isMounted) setSnapshot(makeDemoSnapshot());
      }, 60_000);
      return () => {
        isMounted = false;
        if (timerRef.current) clearInterval(timerRef.current);
      };
    }

    (async () => {
      try {
        const result = await (client as any).graphql({ query: GET_LATEST_SNAPSHOT });
        const data   = (result as any)?.data?.getLatestSnapshot;
        if (data && isMounted) setSnapshot(data);
      } catch (e) {
        console.warn('Initial fetch failed:', e);
      }

      const sub = ((client as any).graphql({ query: ON_FLIGHT_SNAPSHOT }) as any).subscribe({
        next: ({ data }: any) => {
          if (!isMounted) return;
          const incoming = data?.onFlightSnapshot;
          if (incoming) {
            setSnapshot(incoming);
            setIsConnected(true);
            setError(null);
          }
        },
        error: (err: any) => {
          if (!isMounted) return;
          console.error('Subscription error:', err);
          setIsConnected(false);
          setError('Connection lost, retrying...');
        },
      });

      subRef.current = sub;
      if (isMounted) setIsConnected(true);
    })();

    return () => {
      isMounted = false;
      subRef.current?.unsubscribe();
    };
  }, []);

  return { snapshot, isConnected, error, isDemo };
}
