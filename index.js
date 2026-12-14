const { Client } = require('@elastic/elasticsearch');
const { S3Client } = require('@aws-sdk/client-s3');
const createHandler = require('./handler');
const settings = require('./settings.json');

const elastic = new Client(settings.elasticsearch);

// No credentials here — the SDK picks them up from the Lambda's execution role
const s3 = new S3Client({ region: settings.s3.region || 'eu-west-1' });

const handler = createHandler(elastic, s3, settings);

exports.handler = handler;
