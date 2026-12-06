import { firestoreApiRequest } from './firestoreApi';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '';

function hasRemoteExpressBackend() {
  return Boolean(
    API_BASE &&
      !API_BASE.includes('localhost') &&
      !API_BASE.includes('127.0.0.1')
  );
}

export async function apiRequest(endpoint, { method = 'GET', body, headers = {}, getAuthHeaders } = {}) {
  const requiresAiBackend = endpoint === '/mapreduce/run' || endpoint === '/ai/analyze-text';
  if (requiresAiBackend && !API_BASE) {
    throw new Error('AI backend is not connected. Set VITE_API_BASE_URL to your deployed Render API URL, then rebuild and redeploy the frontend.');
  }

  // AI analysis is always executed by the authenticated Node.js backend.
  // Other CRUD operations may continue using the existing Firestore-first mode.
  if (!hasRemoteExpressBackend() && !requiresAiBackend) {
    return firestoreApiRequest(endpoint, { method, body });
  }

  const authHeaders = getAuthHeaders ? await getAuthHeaders() : {};
  const isFormData = body instanceof FormData;

  const finalHeaders = {
    ...authHeaders,
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...headers,
  };

  const response = await fetch(`${API_BASE}${endpoint}`, {
    method,
    headers: finalHeaders,
    body: isFormData ? body : body ? JSON.stringify(body) : undefined,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `API request failed (${response.status})`);
  }
  return data;
}
