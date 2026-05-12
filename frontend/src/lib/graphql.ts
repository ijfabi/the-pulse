export const GET_LATEST_SNAPSHOT = `
  query GetLatestSnapshot {
    getLatestSnapshot {
      pk
      timestamp
      count
      flights {
        icao24
        callsign
        originCountry
        longitude
        latitude
        altitude
        velocity
        heading
      }
    }
  }
`;

export const ON_FLIGHT_SNAPSHOT = `
  subscription OnFlightSnapshot {
    onFlightSnapshot {
      pk
      timestamp
      count
      flights {
        icao24
        callsign
        originCountry
        longitude
        latitude
        altitude
        velocity
        heading
      }
    }
  }
`;
