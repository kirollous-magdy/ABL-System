import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '5s', target: 5 },
    { duration: '10s', target: 5 },
    { duration: '5s', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.05'], // error rate < 5%
    http_req_duration: ['p(95)<1000'], // 95% of requests must complete below 1s
  },
};

const BASE_URL = __ENV.TARGET_URL || 'http://localhost:5000';
const TEST_EMAIL = __ENV.TEST_EMAIL || '';
const TEST_PASSWORD = __ENV.TEST_PASSWORD || '';

export default function () {
  // 1. Health Live Check
  const liveRes = http.get(`${BASE_URL}/api/health/live`);
  check(liveRes, {
    'health/live returns 200': (r) => r.status === 200,
  });

  // 2. Health Ready Check
  const readyRes = http.get(`${BASE_URL}/api/health/ready`);
  check(readyRes, {
    'health/ready returns 200': (r) => r.status === 200,
  });

  // 3. Fetch CSRF Token
  const csrfRes = http.get(`${BASE_URL}/api/auth/csrf`);
  let csrfToken = '';
  if (csrfRes.status === 200 && (csrfRes.headers['Content-Type'] || '').includes('application/json')) {
    try {
      csrfToken = csrfRes.json('token') || '';
    } catch (_) {
      csrfToken = '';
    }
  }
  const csrfOk = check(csrfRes, {
    'auth/csrf returns 200': (r) => r.status === 200,
    'has csrf token': () => csrfToken.length > 0,
  });

  if (csrfOk && csrfToken && TEST_EMAIL && TEST_PASSWORD) {

    // 4. Perform Login
    const loginPayload = JSON.stringify({
      email: TEST_EMAIL,
      password: TEST_PASSWORD,
    });

    const loginParams = {
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-TOKEN': csrfToken,
      },
    };

    const loginRes = http.post(`${BASE_URL}/api/auth/login`, loginPayload, loginParams);
    check(loginRes, {
      'login returns 200': (r) => r.status === 200,
    });
  }

  sleep(1);
}
