/**
 * ADSB.lol API Client
 *
 * adsb.lol is a free, community-run ADS-B aggregator that explicitly allows
 * server/cloud access — unlike OpenSky, which blocks AWS Lambda IPs for
 * anonymous requests.
 *
 * Endpoint: https://api.adsb.lol/v2/aircraft
 *
 * Response format (key fields per aircraft object):
 *   hex       — ICAO24 transponder code
 *   flight    — ATC callsign (may be absent)
 *   lat/lon   — position in decimal degrees
 *   alt_baro  — barometric altitude in feet (convert to metres for consistency)
 *   gs        — ground speed in knots (convert to m/s for consistency)
 *   track     — true heading in degrees
 *   r         — aircraft registration
 *   t         — aircraft type / ICAO type code
 */

import type { FlightState } from './types';

const ADSB_URL      = 'https://api.adsb.lol/v2/aircraft';
const MAX_SAMPLE    = 150;
const FETCH_TIMEOUT = 15_000;

interface AdsbAircraft {
  hex:      string;
  flight?:  string;
  lat?:     number;
  lon?:     number;
  alt_baro?: number | 'ground';
  gs?:      number;
  track?:   number;
  r?:       string;
  t?:       string;
}

interface AdsbResponse {
  ac:  AdsbAircraft[];
  now: number;
  total?: number;
}

export async function fetchFlights(): Promise<{ total: number; sample: FlightState[] }> {
  const controller = new AbortController();
  const timeout    = setTimeout(() => controller.abort(), FETCH_TIMEOUT);

  let response: Response;
  try {
    response = await fetch(ADSB_URL, {
      headers: { Accept: 'application/json', 'User-Agent': 'the-pulse-portfolio/1.0' },
      signal:  controller.signal,
    });
  } catch (err: any) {
    if (err.name === 'AbortError') throw new Error(`ADSB.lol timed out after ${FETCH_TIMEOUT / 1000}s`);
    throw err;
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) throw new Error(`ADSB.lol HTTP ${response.status} ${response.statusText}`);

  const data: AdsbResponse = await response.json();
  if (!data.ac?.length) return { total: 0, sample: [] };

  // Filter: airborne only, must have valid GPS coordinates
  const airborne = data.ac.filter(
    (a) =>
      a.lat != null && a.lon != null &&
      a.alt_baro != null && a.alt_baro !== 'ground' &&
      (a.alt_baro as number) > 0,
  );

  const flights: FlightState[] = airborne.map((a): FlightState => ({
    icao24:        (a.hex ?? '').toLowerCase(),
    callsign:      (a.flight ?? a.r ?? '').trim(),
    originCountry: a.t ?? 'Unknown',
    longitude:     a.lon!,
    latitude:      a.lat!,
    // Convert feet → metres for consistency with the rest of the codebase
    altitude:      Math.round((a.alt_baro as number) * 0.3048),
    // Convert knots → m/s
    velocity:      Math.round((a.gs ?? 0) * 0.5144),
    heading:       Math.round(a.track ?? 0),
  }));

  // Random sample so flights are distributed across the globe visually
  const sample = flights.sort(() => Math.random() - 0.5).slice(0, MAX_SAMPLE);

  console.log(
    `ADSB.lol: ${data.ac.length} total | ${airborne.length} airborne | ${sample.length} sampled`,
  );

  return { total: airborne.length, sample };
}
