import EmbeddedPostgres from 'embedded-postgres';
import { existsSync } from 'node:fs';

const dir = new URL('../.pgdata', import.meta.url).pathname;
const pg = new EmbeddedPostgres({
  databaseDir: dir,
  user: 'sweety',
  password: 'sweety',
  port: 5432,
  persistent: true,
  onLog: () => {},
});

const fresh = !existsSync(`${dir}/PG_VERSION`);
if (fresh) await pg.initialise();
await pg.start();
if (fresh) await pg.createDatabase('sweety');
console.log('PostgreSQL is running on localhost:5432 (user sweety, database sweety). Press Ctrl+C to stop.');

const stop = async () => {
  await pg.stop();
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
