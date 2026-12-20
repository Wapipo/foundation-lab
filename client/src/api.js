// One function per endpoint. Every failure becomes an ApiError with the
// server's { code, message, details } so components can show it.
export class ApiError extends Error {
  constructor(status, code, message, details = []) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function request(method, path, body) {
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : {},
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    // fetch only throws when there is no response at all (server down, offline).
    throw new ApiError(0, 'NETWORK_ERROR', 'Cannot reach the server. Is the API running?');
  }

  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const err = data?.error ?? {};
    throw new ApiError(res.status, err.code ?? 'HTTP_ERROR', err.message ?? `Request failed (${res.status})`, err.details);
  }
  return data;
}

// Only send filters that have a value: ?q=&tag= would just be noise.
function toQuery(params) {
  const clean = Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '');
  const qs = new URLSearchParams(clean).toString();
  return qs ? `?${qs}` : '';
}

export const api = {
  listEntries: (params = {}) => request('GET', `/entries${toQuery(params)}`),
  getEntry: (id) => request('GET', `/entries/${encodeURIComponent(id)}`),
  createEntry: (entry) => request('POST', '/entries', entry),
  updateEntry: (id, changes) => request('PATCH', `/entries/${encodeURIComponent(id)}`, changes),
  deleteEntry: (id) => request('DELETE', `/entries/${encodeURIComponent(id)}`),
  listTags: () => request('GET', '/tags'),
  getStats: () => request('GET', '/stats'),
};
