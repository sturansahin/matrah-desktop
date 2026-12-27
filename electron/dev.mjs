import { spawn } from 'node:child_process';
import electronPath from 'electron';

const child = spawn(String(electronPath), ['.'], {
  stdio: 'inherit',
  env: {
    ...process.env,
    MATRAH_DEV_URL: process.env['MATRAH_DEV_URL'] || 'http://localhost:4200'
  }
});

child.on('close', (code) => process.exit(code ?? 0));
