import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand } from '@aws-sdk/lib-dynamodb';
import { fetchFlights } from './opensky';
import { publishSnapshot } from './publisher';
import type { FlightSnapshot } from './types';

const dynamo     = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const TABLE_NAME = process.env.DYNAMODB_TABLE ?? 'the-pulse-flights';
const TTL        = 24 * 60 * 60;

export const handler = async (): Promise<void> => {
  const { total, sample } = await fetchFlights();

  const snapshot: FlightSnapshot = {
    timestamp: new Date().toISOString(),
    count:     total,
    flights:   sample,
  };

  await dynamo.send(
    new PutCommand({
      TableName: TABLE_NAME,
      Item: {
        pk: 'LATEST',
        ...snapshot,
        expiresAt: Math.floor(Date.now() / 1000) + TTL,
      },
    }),
  );

  await publishSnapshot(snapshot);

  console.log(`Cycle complete — ${total} airborne, ${sample.length} sent to frontend`);
};
