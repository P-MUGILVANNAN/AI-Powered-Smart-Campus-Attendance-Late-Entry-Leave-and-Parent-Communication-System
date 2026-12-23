import mongoose from 'mongoose';
import { connectDatabase, disconnectDatabase } from '../config/database';
import { env } from '../config/env';
import { logger } from '../config/logger';
import { seedDatabase } from './seedCore';

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const demoOnly = args.includes('--demo');
  const reset = args.includes('--reset');

  if (reset && env.NODE_ENV === 'production') {
    logger.error('Refusing to reset database in production environment!');
    process.exit(1);
  }

  await connectDatabase();

  if (reset) {
    logger.warn('Resetting development database...');
    await mongoose.connection.dropDatabase();
  }

  const summary = await seedDatabase({ dryRun, demoOnly });
  logger.info(dryRun ? 'Dry-run seed plan:' : 'Database seeding complete:', summary);

  await disconnectDatabase();
  process.exit(0);
}

main().catch((err) => {
  logger.error('Seeder failed', { error: (err as Error).message });
  process.exit(1);
});
