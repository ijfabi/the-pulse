import type { FlightState } from './types';

const VATSIM_URL    = 'https://data.vatsim.net/v3/vatsim-data.json';
const MAX_SAMPLE    = 150;
const FETCH_TIMEOUT = 15_000;

interface VatsimPilot {
  callsign:    string;
  latitude:    number;
  longitude:   number;
  altitude:    number;
  groundspeed: number;
  heading:     number;
}

interface VatsimResponse {
  pilots: VatsimPilot[];
}

export async function fetchFlights(): Promise<{ total: number; sample: FlightState[] }> {
  const controller = new AbortController();
  const timeout    = setTimeout(() => controller.abort(), FETCH_TIMEOUT);

  let response: Response;
  try {
    response = await fetch(VATSIM_URL, {
      headers: { Accept: 'application/json' },
      signal:  controller.signal,
    });
  } catch (err: any) {
    if (err.name === 'AbortError') throw new Error('VATSIM request timed out');
    throw err;
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) throw new Error(`VATSIM HTTP ${response.status}`);

  const data: VatsimResponse = await response.json();
  if (!data.pilots?.length) return { total: 0, sample: [] };

  const airborne = data.pilots.filter(
    (p) => p.latitude != null && p.longitude != null && p.altitude > 100,
  );

  const flights: FlightState[] = airborne.map((p, i): FlightState => ({
    icao24:        `vat${i.toString(16).padStart(4, '0')}`,
    callsign:      p.callsign,
    originCountry: 'VATSIM',
    longitude:     p.longitude,
    latitude:      p.latitude,
    altitude:      Math.round(p.altitude * 0.3048),
    onGround:      false,
    velocity:      Math.round(p.groundspeed * 0.5144),
    heading:       p.heading,
  }));

  const sample = flights.sort(() => Math.random() - 0.5).slice(0, MAX_SAMPLE);

  console.log(`VATSIM: ${data.pilots.length} total | ${airborne.length} airborne | ${sample.length} sampled`);

  return { total: airborne.length, sample };
}
