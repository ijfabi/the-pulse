/**
 * The Pulse — Lambda Handler
 *
 * Triggered by EventBridge every 60 seconds.
 *
 * Execution pipeline:
 *   1. Fetch  — call the OpenSky Network REST API for live flight states
 *   2. Persist — upsert the snapshot into DynamoDB (pk = "LATEST")
 *               so the frontend has data on first page load (before subscribing)
 *   3. Publish — send a GraphQL mutation to AppSync
 *               which broadcasts the update to all connected WebSocket clients
 *
 * Estimated cost per month (free-tier safe):
 *   Lambda:    ~43,200 invocations  (1/min × 60 × 24 × 30)   — well under 1M free
 *   DynamoDB:  ~43,200 writes                                  — well under 200M free
 *   AppSync:   ~43,200 mutations                               — well under 250K free
 */

import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand } from '@aws-sdk/lib-dynamodb';
import { fetchFlights } from './opensky';
import { publishSnapshot } from './publisher';
import type { FlightSnapshot } from './types';

// Initialise DynamoDB DocumentClient once (reused across warm Lambda invocations)
const dynamo = DynamoDBDocumentClient.from(new DynamoDBClient({}));

const TABLE_NAME    = process.env.DYNAMODB_TABLE ?? 'the-pulse-flights';
const TTL_SECONDS   = 24 * 60 * 60; // 24 hours

export const handler = async (): Promise<void> => {
  const cycleStart = Date.now();
  console.log('─── The Pulse: ingestion cycle started ───');

  // ── Step 1: Fetch ──────────────────────────────────────────────────────────
  const { total, sample } = await fetchFlights();

  const snapshot: FlightSnapshot = {
    timestamp: new Date().toISOString(),
    count:     total,
    flights:   sample,
  };

  // ── Step 2: Persist to DynamoDB ────────────────────────────────────────────
  // We always write to pk = "LATEST", overwriting the previous snapshot.
  // The TTL ensures the item auto-deletes after 24h if Lambda stops running.
  await dynamo.send(
    new PutCommand({
      TableName: TABLE_NAME,
      Item: {
        pk: 'LATEST',
        ...snapshot,
        expiresAt: Math.floor(Date.now() / 1000) + TTL_SECONDS,
      },
    }),
  );
  console.log(`DynamoDB: upserted snapshot (${sample.length} flights stored)`);

  // ── Step 3: Publish to AppSync ────────────────────────────────────────────
  // This HTTP mutation triggers AppSync to push via WebSocket to all subscribers
  await publishSnapshot(snapshot);

  const elapsed = Date.now() - cycleStart;
  console.log(`─── The Pulse: cycle complete in ${elapsed}ms ───`);
  console.log(`    Airborne: ${total.toLocaleString()} flights globally`);
  console.log(`    Sample:   ${sample.length} aircraft sent to frontend`);
};
