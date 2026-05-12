import type { FlightSnapshot } from './types';

const PUBLISH_MUTATION = `
  mutation PublishFlightSnapshot($snapshot: FlightSnapshotInput!) {
    publishFlightSnapshot(snapshot: $snapshot) {
      timestamp
      count
    }
  }
`;

export async function publishSnapshot(snapshot: FlightSnapshot): Promise<void> {
  const endpoint = process.env.APPSYNC_ENDPOINT;
  const apiKey   = process.env.APPSYNC_API_KEY;

  if (!endpoint || !apiKey) {
    throw new Error('Missing APPSYNC_ENDPOINT or APPSYNC_API_KEY');
  }

  const response = await fetch(endpoint, {
    method:  'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key':    apiKey,
    },
    body: JSON.stringify({
      query:     PUBLISH_MUTATION,
      variables: { snapshot },
    }),
  });

  if (!response.ok) {
    throw new Error(`AppSync error: ${response.status} ${response.statusText}`);
  }

  const result = await response.json();

  if (result.errors?.length) {
    throw new Error(`AppSync GraphQL errors: ${JSON.stringify(result.errors)}`);
  }

  console.log(`AppSync: published snapshot [count=${result.data?.publishFlightSnapshot?.count}]`);
}
