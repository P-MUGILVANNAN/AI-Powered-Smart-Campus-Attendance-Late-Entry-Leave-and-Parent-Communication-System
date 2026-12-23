import http from 'http';
import { createApp } from './app';
import { connectDatabase } from './config/database';
import { env } from './config/env';
import { logger } from './config/logger';
import { initSocketIO } from './sockets/socketManager';
import { startScheduledJobs } from './jobs/scheduler';

async function bootstrap() {
  try {
    await connectDatabase();
    const app = createApp();
    const server = http.createServer(app);

    initSocketIO(server);
    startScheduledJobs();

    server.listen(env.PORT, () => {
      logger.info(`CampusSync AI Backend running on http://localhost:${env.PORT}`);
      logger.info(`Swagger API Docs available at http://localhost:${env.PORT}/api/v1/docs`);
    });
  } catch (err) {
    logger.error('Failed to start backend server', { error: (err as Error).message });
    process.exit(1);
  }
}

void bootstrap();
