#!/usr/bin/env node
// Runs the API and nginx side by side in one container, no shell required.
import { spawn } from 'node:child_process';

const APP_ROOT = process.env.APP_ROOT || '/app';

const services = [
  { name: 'api', cmd: 'node', args: ['src/index.js'], cwd: `${APP_ROOT}/api` },
  { name: 'nginx', cmd: 'nginx', args: ['-c', `${APP_ROOT}/nginx/nginx.conf`, '-g', 'daemon off;'], cwd: APP_ROOT },
];

const children = services.map((svc) => {
  const child = spawn(svc.cmd, svc.args, { cwd: svc.cwd, stdio: 'inherit' });
  child.on('exit', (code) => {
    console.error(`[start] "${svc.name}" exited with code ${code}, shutting down`);
    children.forEach((c) => c !== child && c.kill());
    process.exit(code || 1);
  });
  return child;
});

process.on('SIGTERM', () => children.forEach((c) => c.kill('SIGTERM')));
process.on('SIGINT', () => children.forEach((c) => c.kill('SIGINT')));
