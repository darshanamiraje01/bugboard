require('node:dns').setServers(['8.8.8.8', '1.1.1.1']); // local DNS fails on Atlas SRV lookups here
require('dotenv').config();
const mongoose = require('mongoose');

const testUri = process.env.MONGO_URI_TEST;
if (!testUri) {
  throw new Error('MONGO_URI_TEST is not set. Refusing to run tests.');
}
if (testUri === process.env.MONGO_URI) {
  throw new Error('MONGO_URI_TEST must differ from MONGO_URI. Refusing to run against the dev database.');
}

process.env.NODE_ENV = 'test';
jest.setTimeout(30000);

beforeAll(async () => {
  await mongoose.connect(testUri);
  await require('../src/models/Bug').init(); // make sure the text index exists before any search test
});

beforeEach(async () => {
  for (const collection of Object.values(mongoose.connection.collections)) {
    await collection.deleteMany({}); // keeps indexes, removes documents
  }
});

afterAll(async () => {
  await mongoose.disconnect();
});