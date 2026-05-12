#!/usr/bin/env node
import 'source-map-support/register';
import * as cdk from 'aws-cdk-lib';
import { ThePulseStack } from '../lib/stack';

const app = new cdk.App();

new ThePulseStack(app, 'ThePulseStack', {
  tags: {
    Project:     'the-pulse',
    Environment: 'demo',
    ManagedBy:   'CDK',
  },
  description: 'The Pulse — serverless real-time flight tracker',
});
