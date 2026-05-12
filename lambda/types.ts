/**
 * Shared TypeScript types for the Lambda ingestion pipeline.
 * Kept here so opensky.ts, publisher.ts and index.ts all agree on shape.
 */

/** A single aircraft's position and state vector from the OpenSky Network */
export interface FlightState {
  icao24:        string;  // ICAO 24-bit transponder address (unique per aircraft)
  callsign:      string;  // ATC callsign  (e.g. "BAW123")
  originCountry: string;  // Country of aircraft registration
  longitude:     number;  // WGS-84 decimal degrees (-180 to 180)
  latitude:      number;  // WGS-84 decimal degrees  (-90 to 90)
  altitude:      number;  // Barometric altitude in metres
  onGround:      boolean; // True when the aircraft has landed
  velocity:      number;  // Ground speed in m/s
  heading:       number;  // True track angle in degrees (0–360)
}

/** A point-in-time snapshot of global air traffic */
export interface FlightSnapshot {
  timestamp: string;        // ISO 8601 — when this snapshot was captured
  count:     number;        // Total airborne flights globally at this moment
  flights:   FlightState[]; // Sampled subset (≤150 aircraft) for map rendering
}
