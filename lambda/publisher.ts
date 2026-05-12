/**
 * AppSync Publisher
 *
 * Sends a GraphQL mutation to the AppSync HTTP endpoint.
 * AppSync resolves the mutation via a "None" (passthrough) data source,
 * then automatically pushes the payload to every connected WebSocket subscriber.
 *
 * Auth: x-api-key header  (stored in Lambda environment variable)
 */

import type { FlightSnapshot } from './types';

// GraphQL mutation — must match the schema definition exactly
const PUBLISH_MUTATION = /* GraphQL */ `
  mutation PublishFlightSnapshot($snapshot: FlightSnapshotInput!) {
    publishFlightSnapshot(snapshot: $snapshot) {
      timestamp
      count
    }
  }
`;

/**
 * Publishes a flight snapshot to AppSync.
 * Throws on HTTP error or GraphQL errors so the Lambda handler can catch and log.
 */
export async function publishSnapshot(snapshot: FlightSnapshot): Promise<void> {
  const endpoint = process.env.APPSYNC_ENDPOINT;
  const apiKey   = process.env.APPSYNC_API_KEY;

  if (!endpoint || !apiKey) {
    throw new Error('Missing APPSYNC_ENDPOINT or APPSYNC_API_KEY environment variable');
  }

  const response = await fetch(endpoint, {
    method:  'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key':    apiKey,
    },
    body: JSON.stringify({
      query:     PUBLISH_MUTATION,
      variables: {
        snapshot: {
          timestamp: snapshot.timestamp,
          count:     snapshot.count,
          flights:   snapshot.flights,
        },
      },
    }),
  });

  if (!response.ok) {
    throw new Error(`AppSync HTTP error: ${response.status} ${response.statusText}`);
  }

  const result = await response.json();

  if (result.errors?.length) {
    throw new Error(`AppSync GraphQL errors: ${JSON.stringify(result.errors)}`);
  }

  const published = result.data?.publishFlightSnapshot;
  console.log(
    `AppSync: published snapshot ` +
    `[timestamp=${published?.timestamp}, count=${published?.count}]`,
  );
}
