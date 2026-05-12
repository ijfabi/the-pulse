# ✈ The Pulse — Real-Time Air Traffic Visualiser

> A serverless, zero-cost real-time flight tracker built entirely on the **AWS Always Free Tier**.
> Data flows from the OpenSky Network → AWS Lambda → DynamoDB → AppSync WebSockets → Next.js in under 2 seconds.

![Stack](https://img.shields.io/badge/AWS-Lambda%20%7C%20DynamoDB%20%7C%20AppSync-FF9900?logo=amazon-aws)
![Language](https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript)
![Framework](https://img.shields.io/badge/Next.js-14-black?logo=next.js)
![Cost](https://img.shields.io/badge/Monthly%20Cost-%240-brightgreen)

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                        AWS  (Free Tier)                          │
│                                                                         │
│   ┌─────────────────┐  every 60s  ┌─────────────────────────────────┐  │
│   │   EventBridge   │────────────▶│     Lambda  (Node.js 20)        │  │
│   │   Cron Rule     │             │                                 │  │
│   └─────────────────┘             │  1. fetch()  OpenSky REST API   │  │
│                                   │  2. PutItem  DynamoDB           │  │
│                                   │  3. POST     AppSync mutation   │  │
│                                   └──────────────┬──────────────────┘  │
│                                                  │                      │
│                                    ┌─────────────▼──────────────────┐  │
│                                    │    AppSync GraphQL API          │  │
│                                    │    (WebSocket subscriptions)    │  │
│                                    └─────────────┬──────────────────┘  │
│                                                  │                      │
│   ┌──────────────────────────────────────────────┤                      │
│   │  DynamoDB On-Demand                          │                      │
│   │  pk = "LATEST"  (TTL 24h)                    │ WebSocket push       │
│   └──────────────────────────────────────────────┘                      │
└─────────────────────────────────────────────────────────────────────────┘
                                          │
                           ───────────────▼───────────────
                          │       Next.js 14 (Vercel)      │
                          │                                 │
                          │  useFlightStream()              │
                          │    1. query  → DynamoDB seed    │
                          │    2. sub    → live WebSocket   │
                          │                                 │
                          │  <FlightMap />                  │
                          │    react-simple-maps SVG        │
                          │    colour-coded by altitude     │
                           ─────────────────────────────────
```

### Why this architecture?

| Decision | Reasoning |
|---|---|
| **EventBridge + Lambda** instead of a persistent server | No EC2/ECS = no compute costs. Lambda cold starts are ~300ms — fine for 60s polling. |
| **DynamoDB On-Demand** instead of RDS | No VPC, no NAT gateway, no idle costs. A single `pk="LATEST"` item is all we need. |
| **AppSync** instead of API Gateway + WebSocket | AppSync manages WebSocket connection state, reconnection, and fan-out for you. One line of CDK vs. ~200 lines of API Gateway config. |
| **None data source** for the mutation | The Lambda writes to DynamoDB directly via SDK. AppSync only needs to *fan-out* the data, not store it again — so a passthrough resolver is correct and cheaper. |
| **API Key auth** | Appropriate for a public, read-only demo. For production: switch to Cognito + IAM. |

---

## Free Tier Usage (per month)

| Service | Usage | Free Limit | Cost |
|---|---|---|---|
| Lambda | ~43,200 invocations × 256 MB × 5s | 1M req + 400K GB-s | **$0** |
| DynamoDB | ~43,200 writes + reads on-demand | 200M req + 25 GB | **$0** |
| AppSync | ~43,200 mutations + WebSocket minutes | 250K queries + 250K conn-min | **$0** |
| EventBridge | ~43,200 events | 14M events | **$0** |
| **Total** | | | **$0 / month** |

---

## Project Structure

```
the-pulse/
├── infra/                      # AWS CDK (TypeScript)
│   ├── bin/app.ts              # CDK app entry point
│   ├── lib/
│   │   ├── stack.ts            # All AWS resources defined here
│   │   └── schema.graphql      # AppSync GraphQL schema
│   ├── cdk.json
│   └── package.json
│
├── lambda/                     # Ingestion engine
│   ├── index.ts                # Handler — orchestrates the pipeline
│   ├── opensky.ts              # OpenSky Network REST client
│   ├── publisher.ts            # AppSync HTTP mutation publisher
│   └── types.ts                # Shared TypeScript interfaces
│
└── frontend/                   # Next.js 14 (App Router)
    └── src/
        ├── app/
        │   ├── layout.tsx
        │   └── page.tsx        # Root page — composes all components
        ├── components/
        │   ├── FlightMap.tsx   # SVG world map with aircraft markers
        │   └── LiveStats.tsx   # Real-time stat cards
        ├── hooks/
        │   └── useFlightStream.ts  # Amplify subscription + initial query
        └── lib/
            └── graphql.ts      # GQL query & subscription strings
```

---

## Getting Started

### Prerequisites
- Node.js 20+
- AWS CLI configured (`aws configure`)
- AWS CDK CLI (`npm install -g aws-cdk`)

### 1. Bootstrap CDK (once per AWS account/region)

```bash
cd infra
npm install
npm run bootstrap
```

### 2. Deploy AWS Infrastructure

```bash
npm run deploy
```

Copy the three **Outputs** printed at the end:
```
ThePulseStack.AppSyncEndpoint = https://xxx.appsync-api.eu-west-1.amazonaws.com/graphql
ThePulseStack.AppSyncApiKey   = da2-xxxxxxxxxxxxxxxx
ThePulseStack.AwsRegion       = eu-west-1
```

### 3. Configure the Frontend

```bash
cd ../frontend
cp .env.local.example .env.local
# Paste the three values from step 2 into .env.local
```

### 4. Run Locally

```bash
npm install
npm run dev
# Open http://localhost:3000
```

The map will populate with live flight data within 60 seconds of the first Lambda invocation (or immediately if a cached snapshot exists in DynamoDB).

### 5. Deploy Frontend to Vercel (optional)

```bash
npx vercel --prod
# Set the three NEXT_PUBLIC_ env vars in the Vercel dashboard
```

---

## How It Works — The Data Pipeline

### Step 1 — EventBridge fires every minute
```
rate(1 minute) → Lambda invocation
```

### Step 2 — Lambda fetches OpenSky data
```typescript
// opensky.ts
const data = await fetch('https://opensky-network.org/api/states/all');
// Response: { states: [ [icao24, callsign, country, ..., lon, lat, alt, ...], ... ] }
// We filter airborne flights, take a random 150-aircraft sample
```

### Step 3 — Lambda writes to DynamoDB
```typescript
// index.ts
await dynamo.send(new PutCommand({
  TableName: 'the-pulse-flights',
  Item: { pk: 'LATEST', timestamp, count, flights, expiresAt }
}));
// pk = "LATEST" is overwritten every minute — only one item ever exists
```

### Step 4 — Lambda triggers AppSync subscription
```typescript
// publisher.ts
await fetch(APPSYNC_ENDPOINT, {
  method: 'POST',
  headers: { 'x-api-key': API_KEY },
  body: JSON.stringify({ query: PUBLISH_MUTATION, variables: { snapshot } })
});
// AppSync resolves this mutation via a "None" (passthrough) data source
// then broadcasts the result to all connected WebSocket clients
```

### Step 5 — Next.js receives the update via WebSocket
```typescript
// useFlightStream.ts
const sub = client.graphql({ query: ON_FLIGHT_SNAPSHOT }).subscribe({
  next: ({ data }) => setSnapshot(data.onFlightSnapshot),
});
// React re-renders the map with the new flight positions
```

---

## Key Technical Concepts (for recruiter conversations)

**Q: Why use AppSync instead of API Gateway WebSockets?**
AppSync manages the entire WebSocket lifecycle — connection state, reconnection, fan-out to thousands of subscribers — out of the box. API Gateway WebSockets require you to manage connection IDs in DynamoDB yourself and write Lambda functions to broadcast messages. AppSync's `@aws_subscribe` directive wires subscriptions to mutations in a single line of GraphQL.

**Q: What is a "None" data source in AppSync?**
It's a passthrough resolver that performs no I/O. The Lambda writes to DynamoDB directly (faster, cheaper). AppSync only needs to receive the mutation and broadcast it to subscribers — there's no need to read from or write to any database inside AppSync.

**Q: Why not use DynamoDB Streams to trigger the subscription?**
DynamoDB Streams → Lambda → AppSync would add latency and another Lambda invocation. The current architecture is simpler: one Lambda does all three steps (fetch → persist → publish) in sequence.

**Q: How is this truly $0?**
Lambda free tier: 1M requests/month. We use ~43,200 (60×24×30). DynamoDB free tier: 200M requests/month. We use ~86,400. AppSync free tier: 250K connection-minutes/month. Even with 10 concurrent users, that's well under the limit.

---

## Extending the Project

Some ideas to go further:

- **Heatmap mode** — aggregate flights by region using a grid and render as a choropleth
- **Country filter** — add a UI control to highlight aircraft by origin country
- **Historical replay** — store every snapshot (not just LATEST) and build a time-scrubber
- **Alert system** — Lambda → SNS → email when flight count drops below a threshold
- **Cognito auth** — swap API key for user pools to gate access to certain views
- **Multi-region** — replicate the stack to us-east-1 + eu-west-1 using CDK with environment configs

---

## License

MIT — free to use, modify, and showcase.
