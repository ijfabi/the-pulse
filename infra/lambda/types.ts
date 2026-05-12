export interface FlightState {
  icao24:        string;
  callsign:      string;
  originCountry: string;
  longitude:     number;
  latitude:      number;
  altitude:      number;
  onGround:      boolean;
  velocity:      number;
  heading:       number;
}

export interface FlightSnapshot {
  timestamp: string;
  count:     number;
  flights:   FlightState[];
}
