#!/usr/bin/env node
// Runs the API and nginx side by side in one container, no shell required.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const APP_ROOT = process.env.APP_ROOT || '/app';

function renderNginxConfig() {
  const template = readFileSync(`${APP_ROOT}/nginx/nginx.conf.template`, 'utf8');
  const { AUTH_USER, AUTH_PASSWORD } = process.env;

  let authBlock = '';
  if (AUTH_USER && AUTH_PASSWORD) {
    // nginx's auth_basic understands the legacy htpasswd "{SHA}" scheme
    // natively (plain SHA1 + base64), so this needs no extra package
    // (no apache2-utils/htpasswd binary) to generate.
    const digest = createHash('sha1').update(AUTH_PASSWORD).digest('base64');
    writeFileSync(`${APP_ROOT}/nginx/.htpasswd`, `${AUTH_USER}:{SHA}${digest}\n`);
    authBlock = `auth_basic "Web Analytics";\n    auth_basic_user_file ${APP_ROOT}/nginx/.htpasswd;`;
    console.log('[start] basic auth enabled (AUTH_USER/AUTH_PASSWORD set)');
  } else {
    console.log('[start] basic auth disabled (set AUTH_USER + AUTH_PASSWORD to enable)');
  }

  writeFileSync(`${APP_ROOT}/nginx/nginx.conf`, template.replace('__AUTH_BLOCK__', authBlock));
}

renderNginxConfig();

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
