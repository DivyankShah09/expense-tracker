import EmbeddedPostgres from 'embedded-postgres';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes, randomInt } from 'node:crypto';
import { spawnSync } from 'node:child_process';

const port = randomInt(20000, 50000);
const password = randomBytes(24).toString('hex');
const pg = new EmbeddedPostgres({
  databaseDir: mkdtempSync(join(tmpdir(), 'et-test-')),
  user: 'postgres',
  password,
  port,
  persistent: false,
  autoRehydrateSymlinks: true,
  onLog: () => {},
  postgresFlags: [
    '-c',
    'listen_addresses=127.0.0.1',
    '-c',
    'unix_socket_directories=',
  ],
});
await pg.initialise();
try {
  await pg.start();
  const run = spawnSync(
    process.execPath,
    [
      'node_modules/jest/bin/jest.js',
      '--config',
      'test/jest-e2e.json',
      '--runInBand',
    ],
    {
      stdio: 'inherit',
      env: {
        ...process.env,
        NODE_ENV: 'test',
        ET_TEST_PORT: String(port),
        ET_TEST_PASSWORD: password,
        JWT_SECRET: randomBytes(32).toString('hex'),
        FRONTEND_URL: 'http://localhost:3000',
      },
    },
  );
  process.exitCode = run.status ?? 1;
} finally {
  await pg.stop();
}
