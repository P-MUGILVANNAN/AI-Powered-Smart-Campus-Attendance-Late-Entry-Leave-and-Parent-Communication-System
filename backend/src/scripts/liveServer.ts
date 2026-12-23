import http from 'http';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectDatabase, disconnectDatabase } from '../config/database';
import { createApp } from '../app';
import { initSocketIO } from '../sockets/socketManager';
import { seedDatabase } from '../seeders/seedCore';
import { env } from '../config/env';

async function main() {
  const mongod = await MongoMemoryServer.create();
  await connectDatabase(mongod.getUri());
  const summary = await seedDatabase({ demoOnly: true, studentCount: 30 });
  console.log('SEED_SUMMARY:', JSON.stringify(summary));

  const app = createApp();
  const server = http.createServer(app);
  initSocketIO(server);

  server.listen(env.PORT, () => {
    console.log(`LIVE_BACKEND_READY: http://localhost:${env.PORT}`);
  });

  process.on('SIGINT', async () => {
    await disconnectDatabase();
    await mongod.stop();
    process.exit(0);
  });
}

void main();
