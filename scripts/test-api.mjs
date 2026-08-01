import https from 'node:https';

const BASE_URL = 'https://heuristic-newton.195-250-26-22.plesk.page';

function checkEndpoint(path) {
  return new Promise((resolve) => {
    const url = `${BASE_URL}${path}`;
    const req = https.get(url, (res) => {
      let body = '';
      res.on('data', (chunk) => body += chunk);
      res.on('end', () => {
        const status = res.statusCode;
        const headers = JSON.stringify(res.headers, null, 2);
        console.log(`\n=== [${status}] GET ${path} ===`);
        console.log(`Headers:\n${headers}`);
        console.log(`Body:\n${body.substring(0, 2000)}`);
        resolve(status);
      });
    });
    req.on('error', (err) => {
      console.error(`[ERROR] GET ${path}:`, err.message);
      resolve(0);
    });
  });
}

async function run() {
  console.log(`Testing: ${BASE_URL}\n`);
  await checkEndpoint('/api/health/live');
  await checkEndpoint('/api/health/ready');
}

run();
