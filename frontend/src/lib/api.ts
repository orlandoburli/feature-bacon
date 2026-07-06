// `??` (não `||`) para permitir NEXT_PUBLIC_API_URL="" em build-time — nesse caso
// os fetches usam caminho relativo (mesma origem), útil quando a UI é servida
// atrás do mesmo host/proxy que expõe a API do core (ex.: Ingress same-origin).
const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8080';

async function fetchAPI<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
  });
  if (!res.ok) {
    const error = await res.json().catch(() => ({}));
    throw new Error(error.detail || `API error ${res.status}`);
  }
  return res.json();
}

export interface Flag {
  key: string;
  type: string;
  semantics: string;
  enabled: boolean;
  description?: string;
  rules?: Rule[];
  defaultResult?: { enabled: boolean; variant: string };
  createdAt?: number;
  updatedAt?: number;
}

export interface Rule {
  conditions?: Condition[];
  rolloutPercentage: number;
  variant: string;
}

export interface Condition {
  attribute: string;
  operator: string;
  valueJson: string;
}

export interface Experiment {
  key: string;
  name: string;
  status: string;
  stickyAssignment: boolean;
  variants?: { key: string; description?: string }[];
  allocation?: { variantKey: string; percentage: number }[];
  createdAt?: number;
  updatedAt?: number;
}

export interface APIKey {
  id: string;
  keyPrefix: string;
  scope: string;
  name: string;
  createdAt?: number;
  revokedAt?: number;
}

export interface PaginatedResponse {
  pagination: { page: number; perPage: number; total: number; totalPages: number };
}

// Os handlers do core (backend/internal/api/handlers/*.go) respondem listagens como
// {"data": [...], "pagination": {...}} e get/create/update como o objeto puro, sem
// wrapper (`json.NewEncoder(w).Encode(resp)` direto — nunca {flag: resp}). Os tipos
// abaixo refletem isso; não inventar wrappers que a API nunca teve.
export interface APIKeyCreateResult {
  id: string;
  rawKey: string;
  prefix: string;
  scope: string;
  name: string;
  createdAt?: string;
}

export const flagsAPI = {
  list: (page = 1) =>
    fetchAPI<{ data: Flag[] } & PaginatedResponse>(`/api/v1/flags?page=${page}`),
  get: (key: string) => fetchAPI<Flag>(`/api/v1/flags/${key}`),
  create: (flag: Partial<Flag>) =>
    fetchAPI<Flag>('/api/v1/flags', { method: 'POST', body: JSON.stringify(flag) }),
  update: (key: string, flag: Partial<Flag>) =>
    fetchAPI<Flag>(`/api/v1/flags/${key}`, { method: 'PUT', body: JSON.stringify(flag) }),
  delete: (key: string) => fetchAPI<void>(`/api/v1/flags/${key}`, { method: 'DELETE' }),
};

export const experimentsAPI = {
  list: (page = 1) =>
    fetchAPI<{ data: Experiment[] } & PaginatedResponse>(
      `/api/v1/experiments?page=${page}`
    ),
  get: (key: string) => fetchAPI<Experiment>(`/api/v1/experiments/${key}`),
  create: (exp: Partial<Experiment>) =>
    fetchAPI<Experiment>('/api/v1/experiments', {
      method: 'POST',
      body: JSON.stringify(exp),
    }),
  update: (key: string, exp: Partial<Experiment>) =>
    fetchAPI<Experiment>(`/api/v1/experiments/${key}`, {
      method: 'PUT',
      body: JSON.stringify(exp),
    }),
  start: (key: string) =>
    fetchAPI<void>(`/api/v1/experiments/${key}/start`, { method: 'POST' }),
  pause: (key: string) =>
    fetchAPI<void>(`/api/v1/experiments/${key}/pause`, { method: 'POST' }),
  complete: (key: string) =>
    fetchAPI<void>(`/api/v1/experiments/${key}/complete`, { method: 'POST' }),
};

export const apiKeysAPI = {
  list: (page = 1) =>
    fetchAPI<{ data: APIKey[] } & PaginatedResponse>(`/api/v1/api-keys?page=${page}`),
  create: (data: { name: string; scope: string }) =>
    fetchAPI<APIKeyCreateResult>('/api/v1/api-keys', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  revoke: (id: string) => fetchAPI<void>(`/api/v1/api-keys/${id}`, { method: 'DELETE' }),
};

export const healthAPI = {
  readyz: () =>
    fetchAPI<{
      status: string;
      modules: Record<string, { status: string; latency_ms?: number; message?: string }>;
    }>('/readyz'),
};
