// Central configuration for the harness.
//
// Values read from process.env are inlined by Create React App at build time,
// so changing them requires restarting `npm start` or rebuilding. See
// .env.example for the list of supported variables.

function positiveIntFromEnv(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

// Base URL of the backend API, without a trailing slash.
// The default, `/api`, is same-origin: in development src/setupProxy.js
// forwards it to PROXY_TARGET, which avoids browser CORS. Set
// REACT_APP_API_URL to call a backend directly (the backend must then allow
// this origin via CORS). Production builds have no proxy, so they need either
// REACT_APP_API_URL or a host-level rewrite of `/api`.
export const API_BASE = (process.env.REACT_APP_API_URL || '/api').replace(/\/+$/, '');

// Number of test cases in one session, i.e. per auth code. The default is the
// number of GauntletBench tasks per application. The backend numbers test cases
// from 1 and has its own upper bound on the number it serves, which must be at
// least this value.
export const TOTAL_TESTCASES = positiveIntFromEnv(process.env.REACT_APP_TOTAL_TESTCASES, 27);

// Per-test-case time limit. The backend enforces the same 40 minutes when a
// result is uploaded (TESTCASE_TIMEOUT_MINUTES), so keep the two in sync.
export const TIMEOUT_LIMIT_MINUTES = 40;
export const TIMEOUT_WARNING_MINUTES = 35;

// YouTube video IDs of the demo videos, keyed by the application name that the
// backend returns for an auth code. An application without an entry gets no
// demo video.
export const DEMO_VIDEOS = {
  circuit: 'bU5zztXSnjk',
  flightradar: 'CQsKjizsID4',
  voidcut: 'zS_8YdKwsx8',
  clone3d: 'Yr1hH7tWp28',
  graph: '8yWhj0ivqPY',
};

export function getDemoVideoId(appName) {
  return DEMO_VIDEOS[appName] || null;
}
