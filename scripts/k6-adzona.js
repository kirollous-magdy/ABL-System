// Adzona k6 load test script.
// Comprehensive: covers health, auth/csrf, public endpoints, SPA page, and authenticated flows.
//
// Usage examples:
//   # Local backend (http://127.0.0.1:5000)
//   k6 run scripts/k6-adzona.js -e TARGET_URL=http://127.0.0.1:5000
//
//   # Live deployment
//   k6 run scripts/k6-adzona.js -e TARGET_URL=https://heuristic-newton.195-250-26-22.plesk.page
//   # Or against the API sub-path directly:
//   k6 run scripts/k6-adzona.js -e TARGET_URL=https://heuristic-newton.195-250-26-22.plesk.page/api -e BASE_KIND=api
//
//   # Authenticated run:
//   k6 run scripts/k6-adzona.js -e TARGET_URL=http://127.0.0.1:5000 \
//       -e TEST_EMAIL=mariogerges@ceo.com -e TEST_PASSWORD='...'

import http from 'k6/http';
import { check, group, sleep } from 'k6';
import { Trend, Counter } from 'k6/metrics';

const RAW_BASE = (__ENV.TARGET_URL || 'http://127.0.0.1:5000').replace(/\/+$/, '');
const BASE_KIND = (__ENV.BASE_KIND || (RAW_BASE.endsWith('/api') ? 'api' : 'auto')).toLowerCase();
// If user pointed at the site root, prefix /api for API calls otherwise use as-is.
const API_BASE = BASE_KIND === 'site' ? `${RAW_BASE}/api` : RAW_BASE;
// The site base is the SPA root (same host). Use RAW_BASE unless user said BASE_KIND=api.
const SITE_BASE = BASE_KIND === 'api' ? RAW_BASE.replace(/\/api$/, '') || RAW_BASE : RAW_BASE;

const TEST_EMAIL = __ENV.TEST_EMAIL || '';
const TEST_PASSWORD = __ENV.TEST_PASSWORD || '';
const SPA_PATH = __ENV.SPA_PATH || '/';

// Custom metrics
const csrfFailures = new Counter('csrf_failures');
const loginFailures = new Counter('login_failures');
const authedEndpointFailures = new Counter('authed_endpoint_failures');
const spaLoadMs = new Trend('spa_load_ms', true);

const rampProfile = {
  stages: [
    { duration: '20s', target: 5 },   // warm up
    { duration: '40s', target: 20 },  // steady moderate load
    { duration: '20s', target: 0 },   // ramp down
  ],
  thresholds: {
    http_req_failed: ['rate<0.05'],
    http_req_duration: ['p(95)<1200', 'p(99)<2500'],
    csrf_failures: ['count<10'],
    login_failures: ['count<5'],
    authed_endpoint_failures: ['count<20'],
  },
};

const smokeProfile = {
  vus: 1,
  iterations: 1,
  thresholds: rampProfile.thresholds,
};

export const options = __ENV.SMOKE === 'true' ? smokeProfile : rampProfile;

function extractCsrf(res) {
  try {
    const body = res.json();
    return (body && body.token) ? String(body.token) : '';
  } catch (_) {
    return '';
  }
}

export function setup() {
  // Probe once to surface obvious misconfigurations early.
  const live = http.get(`${API_BASE}/health/live`);
  if (live.status !== 200) {
    console.warn(`setup: health/live responded ${live.status} from ${API_BASE}/health/live`);
  }
  return { baseUrl: API_BASE, siteUrl: SITE_BASE };
}

export default function (data) {
  const api = data.baseUrl;
  const site = data.siteUrl;

  // ---- Health endpoints (anonymous) ----
  group('health', () => {
    const live = http.get(`${api}/health/live`);
    check(live, {
      'health/live is 200': (r) => r.status === 200,
    });

    const ready = http.get(`${api}/health/ready`);
    check(ready, {
      'health/ready is 200 or 503': (r) => r.status === 200 || r.status === 503,
    });
  });

  // ---- SPA page load ----
  group('spa', () => {
    const t0 = Date.now();
    const page = http.get(`${site}${SPA_PATH}`, { redirects: 5 });
    spaLoadMs.add(Date.now() - t0);
    check(page, {
      'SPA returns 200': (r) => r.status === 200,
      'SPA has root div': (r) => (r.body || '').includes('<div id="root"'),
    });
  });

  // ---- Auth: CSRF + login ----
  let csrfToken = '';
  let cookieJar = http.cookieJar();

  group('auth', () => {
    const csrfRes = http.get(`${api}/auth/csrf`);
    csrfToken = extractCsrf(csrfRes);
    const csrfOk = check(csrfRes, {
      'csrf endpoint 200': (r) => r.status === 200,
      'csrf content-type json': (r) => (r.headers['Content-Type'] || '').includes('application/json'),
      'csrf has token': () => csrfToken.length > 0,
    });
    if (!csrfOk) csrfFailures.add(1);

    if (csrfToken && TEST_EMAIL && TEST_PASSWORD) {
      const loginRes = http.post(
        `${api}/auth/login`,
        JSON.stringify({ email: TEST_EMAIL, password: TEST_PASSWORD }),
        {
          headers: {
            'Content-Type': 'application/json',
            'X-CSRF-TOKEN': csrfToken,
          },
        },
      );
      const loginOk = check(loginRes, {
        'login returns 200': (r) => r.status === 200,
        'login returns auth user': (r) => {
          try { return !!r.json('email'); } catch (_) { return false; }
        },
      });
      if (!loginOk) {
        loginFailures.add(1);
        console.warn(`login failed: ${loginRes.status} ${loginRes.body ? String(loginRes.body).slice(0,200) : ''}`);
      }
    }
  });

  // ---- Authenticated endpoints ----
  // Only attempt these when we have credentials, otherwise expect 401 (still a valid check).
  group('authenticated_endpoints', () => {
    const headers = csrfToken
      ? { 'X-CSRF-TOKEN': csrfToken, 'Accept': 'application/json' }
      : { 'Accept': 'application/json' };

    const endpoints = [
      { path: '/auth/me', expectAuth: true },
      { path: '/teams',   expectAuth: true },
      { path: '/members', expectAuth: true },
      { path: '/clients', expectAuth: true },
      { path: '/tasks',   expectAuth: true },
      { path: '/briefs',  expectAuth: true },
      { path: '/activities', expectAuth: true },
    ];

    for (const ep of endpoints) {
      const r = http.get(`${api}${ep.path}`, { headers });
      const expectedStatus = (ep.expectAuth && (!TEST_EMAIL || !TEST_PASSWORD)) ? [401, 403] : [200];
      const ok = check(r, {
        [`${ep.path} status acceptable`]: (rr) => expectedStatus.includes(rr.status),
      });
      if (!ok) {
        authedEndpointFailures.add(1);
        console.warn(`${ep.path} returned ${r.status}`);
      }
    }
  });

  sleep(Math.random() * 0.5); // jitter
}
