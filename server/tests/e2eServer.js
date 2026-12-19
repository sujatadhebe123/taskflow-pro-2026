import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { createApplication } from '../app.js';

const port = Number(process.env.E2E_API_PORT || 5001);
process.env.JWT_SECRET = 'taskflow-playwright-only-secret';
process.env.CLIENT_URL = process.env.CLIENT_URL || 'http://127.0.0.1:5173';
delete process.env.GROQ_API_KEY;

const replicaSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
await mongoose.connect(replicaSet.getUri());
const application = createApplication();
let stopping = false;

await new Promise((resolve, reject) => {
  application.httpServer.once('error', reject);
  application.httpServer.listen(port, '127.0.0.1', resolve);
});
console.log(`TaskFlow E2E API ready on 127.0.0.1:${port}`);

async function shutdown() {
  if (stopping) return;
  stopping = true;
  try {
    await new Promise(resolve => application.io.close(resolve));
  } finally {
    await mongoose.disconnect();
    await replicaSet.stop();
  }
}

process.once('SIGINT', () => { void shutdown(); });
process.once('SIGTERM', () => { void shutdown(); });
