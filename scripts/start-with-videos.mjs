/**
 * `npm start` / `npm run web` / `android` / `ios`: start the temporary video server first, then
 * Expo with the same arguments, so episodes play without a second terminal. Remove this wrapper
 * (back to plain `expo start`) once videos stream from Cloudflare R2.
 */
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';

import { startVideoServer } from './serve-videos.mjs';

await startVideoServer();

const expoCli = createRequire(import.meta.url).resolve('expo/bin/cli');
const expo = spawn(process.execPath, [expoCli, ...process.argv.slice(2)], { stdio: 'inherit' });

expo.on('exit', (code, signal) => process.exit(signal ? 1 : (code ?? 0)));
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => expo.kill(signal));
}
