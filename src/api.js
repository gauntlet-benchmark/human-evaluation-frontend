import { API_BASE } from './config';

export async function getAppName(authCode) {
  const res = await fetch(`${API_BASE}/app-name?auth_code=${encodeURIComponent(authCode)}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Invalid auth code' }));
    throw new Error(err.detail);
  }
  return res.json();
}

export async function getAppUrl(authCode) {
  const res = await fetch(`${API_BASE}/app-url?auth_code=${encodeURIComponent(authCode)}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Invalid auth code' }));
    throw new Error(err.detail);
  }
  return res.json();
}

export async function fetchTestcase(authCode, number) {
  const res = await fetch(
    `${API_BASE}/testcase?auth_code=${encodeURIComponent(authCode)}&number=${number}`
  );
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Failed to load testcase' }));
    throw new Error(err.detail);
  }
  return res.json();
}

export async function uploadResult(authCode, number, file) {
  const form = new FormData();
  form.append('file', file);
  form.append('auth_code', authCode);
  form.append('number', String(number));
  const res = await fetch(`${API_BASE}/upload`, { method: 'POST', body: form });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: 'Upload failed' }));
    throw new Error(err.detail);
  }
  return res.json();
}
