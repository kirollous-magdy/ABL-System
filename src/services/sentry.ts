export function initSentry() {
  const dsn = import.meta.env.VITE_SENTRY_DSN;
  if (!dsn) {
    return;
  }

  void import('@sentry/react').then((Sentry) => {
    Sentry.init({
      dsn,
      environment: import.meta.env.MODE || 'development',
      release: import.meta.env.VITE_SENTRY_RELEASE,
      tracesSampleRate: 0.05,
      beforeSend(event) {
        if (event.request?.headers) {
          for (const header of Object.keys(event.request.headers)) {
            if (/authorization|cookie|csrf|xsrf/i.test(header)) delete event.request.headers[header];
          }
        }
        if (event.request) delete event.request.data;
        return event;
      },
    });
  }).catch(() => {});
}
