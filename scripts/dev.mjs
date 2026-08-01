import { spawn, spawnSync } from 'node:child_process';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const apiUrl = 'http://127.0.0.1:5000';
const processes = [];
let shuttingDown = false;

const networkHost = Object.values(os.networkInterfaces())
  .flat()
  .find(address => address?.family === 'IPv4' && !address.internal)?.address || '';

const assertPortAvailable = port => new Promise((resolve, reject) => {
  const server = net.createServer();
  server.once('error', error => reject(new Error(`Port ${port} is already in use. Stop the existing process, then run npm run dev again. (${error.code})`)));
  server.once('listening', () => server.close(resolve));
  server.listen(port, '127.0.0.1');
});

const killTree = child => {
  if (!child || child.exitCode !== null) return;
  if (process.platform === 'win32') {
    spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
  } else {
    child.kill('SIGTERM');
  }
};

const shutdown = exitCode => {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of processes) killTree(child);
  process.exitCode = exitCode;
};

const start = (name, command, args, options = {}) => {
  const child = spawn(command, args, {
    cwd: root,
    stdio: 'inherit',
    shell: false,
    ...options,
  });
  processes.push(child);
  child.on('exit', (code, signal) => {
    if (shuttingDown) return;
    console.error(`${name} stopped unexpectedly (${signal || code || 0}).`);
    shutdown(code || 1);
  });
  return child;
};

const waitForApi = async () => {
  for (let attempt = 0; attempt < 120; attempt += 1) {
    try {
      const response = await fetch(`${apiUrl}/api/health/ready`);
      if (response.ok) return;
    } catch {
      // The API may still be building, migrating, or starting.
    }
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  throw new Error('The API did not become ready within 60 seconds.');
};

const isHealthy = async url => {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(2000) });
    return response.ok;
  } catch {
    return false;
  }
};

try {
  const existingApi = await isHealthy(`${apiUrl}/api/health/ready`);
  const existingFrontend = await isHealthy('http://127.0.0.1:3000/health/ready');
  if (existingApi && existingFrontend) {
    console.log('\n  VITE is already running');
    console.log('  ➜  Local:   http://localhost:3000/');
    if (networkHost) console.log(`  ➜  Network: http://${networkHost}:3000/`);
    process.exitCode = 0;
  } else {
  await Promise.all([assertPortAvailable(3000), assertPortAvailable(5000)]);

  const build = spawnSync('dotnet', ['build', 'backend/Adzona.API.csproj'], {
    cwd: root,
    stdio: 'inherit',
    shell: false,
  });
  if (build.status !== 0) throw new Error('Backend build failed.');

  start('API', 'dotnet', ['run', '--project', 'backend/Adzona.API.csproj', '--no-build'], {
    env: {
      ...process.env,
      ASPNETCORE_ENVIRONMENT: 'Development',
      ASPNETCORE_URLS: apiUrl,
    },
  });
  await waitForApi();

  start('Frontend', process.execPath, [
    path.join(root, 'node_modules/vite/bin/vite.js'),
    '--port=3000',
    '--host=0.0.0.0',
    '--strictPort',
  ], {
    env: {
      ...process.env,
      VITE_NETWORK_HOST: networkHost,
    },
  });

  console.log('\n  Press Ctrl+C to stop the frontend and API.\n');
  }
} catch (error) {
  console.error(`Development startup failed: ${error instanceof Error ? error.message : error}`);
  shutdown(1);
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));
process.on('exit', () => {
  for (const child of processes) killTree(child);
});
