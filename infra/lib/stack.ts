import * as path from 'path';
import * as cdk from 'aws-cdk-lib';
import * as appsync from 'aws-cdk-lib/aws-appsync';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as events from 'aws-cdk-lib/aws-events';
import * as targets from 'aws-cdk-lib/aws-events-targets';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as nodejs from 'aws-cdk-lib/aws-lambda-nodejs';
import { Construct } from 'constructs';

export class ThePulseStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    const flightTable = new dynamodb.Table(this, 'FlightTable', {
      tableName:           'the-pulse-flights',
      partitionKey:        { name: 'pk', type: dynamodb.AttributeType.STRING },
      billingMode:         dynamodb.BillingMode.PAY_PER_REQUEST,
      timeToLiveAttribute: 'expiresAt',
      removalPolicy:       cdk.RemovalPolicy.DESTROY,
    });

    const api = new appsync.GraphqlApi(this, 'ThePulseAPI', {
      name:       'the-pulse-api',
      definition: appsync.Definition.fromFile(path.join(__dirname, 'schema.graphql')),
      authorizationConfig: {
        defaultAuthorization: {
          authorizationType: appsync.AuthorizationType.API_KEY,
          apiKeyConfig: {
            name:        'the-pulse-default-key',
            description: 'Default API key',
            expires:     cdk.Expiration.after(cdk.Duration.days(365)),
          },
        },
      },
      logConfig: {
        fieldLogLevel:        appsync.FieldLogLevel.ERROR,
        excludeVerboseContent: true,
      },
    });

    const dynamoDs = api.addDynamoDbDataSource('DynamoSource', flightTable);

    dynamoDs.createResolver('GetLatestSnapshotResolver', {
      typeName:  'Query',
      fieldName: 'getLatestSnapshot',
      requestMappingTemplate: appsync.MappingTemplate.fromString(`
        {
          "version": "2017-02-28",
          "operation": "GetItem",
          "key": { "pk": $util.dynamodb.toDynamoDBJson("LATEST") }
        }
      `),
      responseMappingTemplate: appsync.MappingTemplate.fromString('$util.toJson($ctx.result)'),
    });

    const noneDs = api.addNoneDataSource('PassthroughSource');

    noneDs.createResolver('PublishFlightSnapshotResolver', {
      typeName:  'Mutation',
      fieldName: 'publishFlightSnapshot',
      requestMappingTemplate: appsync.MappingTemplate.fromString(`
        {
          "version": "2017-02-28",
          "payload": {
            "pk":        "LATEST",
            "timestamp": "$ctx.args.snapshot.timestamp",
            "count":     $ctx.args.snapshot.count,
            "flights":   $util.toJson($ctx.args.snapshot.flights)
          }
        }
      `),
      responseMappingTemplate: appsync.MappingTemplate.fromString('$util.toJson($ctx.result)'),
    });

    const ingestionFn = new nodejs.NodejsFunction(this, 'IngestionFunction', {
      functionName: 'the-pulse-ingestion',
      entry:        path.join(__dirname, '../lambda/index.ts'),
      handler:      'handler',
      runtime:      lambda.Runtime.NODEJS_20_X,
      timeout:      cdk.Duration.seconds(30),
      memorySize:   256,
      environment: {
        DYNAMODB_TABLE:   flightTable.tableName,
        APPSYNC_ENDPOINT: api.graphqlUrl,
        APPSYNC_API_KEY:  api.apiKey ?? '',
        NODE_OPTIONS:     '--enable-source-maps',
      },
      bundling: {
        minify:          false,
        sourceMap:       true,
        externalModules: ['@aws-sdk/*'],
      },
    });

    flightTable.grantWriteData(ingestionFn);

    ingestionFn.addToRolePolicy(
      new iam.PolicyStatement({
        actions:   ['appsync:GraphQL'],
        resources: [`${api.arn}/types/Mutation/*`],
      }),
    );

    const schedule = new events.Rule(this, 'IngestionSchedule', {
      ruleName: 'the-pulse-ingestion-schedule',
      schedule: events.Schedule.rate(cdk.Duration.minutes(1)),
    });

    schedule.addTarget(new targets.LambdaFunction(ingestionFn, { retryAttempts: 1 }));

    new cdk.CfnOutput(this, 'AppSyncEndpoint', { value: api.graphqlUrl });
    new cdk.CfnOutput(this, 'AppSyncApiKey',   { value: api.apiKey ?? '' });
    new cdk.CfnOutput(this, 'AwsRegion',        { value: this.region });
    new cdk.CfnOutput(this, 'DynamoTableName',  { value: flightTable.tableName });
  }
}
