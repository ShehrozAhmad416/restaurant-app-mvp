// The ONLY place the server address is set.
//
//  • Phone with Expo Go: your laptop's Wi-Fi IP, e.g. http://192.168.100.38:5000
//    (run `npm run dev` in /server; it prints the right address).
//  • Android emulator:  http://10.0.2.2:5000
//  • iOS simulator / web on the same laptop: http://localhost:5000
//
// You can also set EXPO_PUBLIC_API_URL in a .env file in the project root
// instead of editing this line. "localhost" on a phone means the PHONE, not your laptop.
export const BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'http://192.168.100.38:5000';

const TIMEOUT_MS = 10000;

let authToken = null;
let onUnauthorized = null;

// AuthContext calls these so every request automatically carries the token.
export const setAuthToken = (token) => {
  authToken = token;
};
export const setUnauthorizedHandler = (handler) => {
  onUnauthorized = handler;
};

export class ApiError extends Error {
  constructor(message, status, data) {
    super(message);
    this.name = 'ApiError';
    this.status = status; // 0 = could not reach the server
    this.data = data;
  }
}

/**
 * Sends a request to the server.
 * - adds the JSON header, and "Authorization: Bearer <token>" when logged in
 * - parses the JSON response
 * - throws ApiError with the SERVER's message when the request fails
 */
export async function request(path, { method = 'GET', body, token = authToken } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  let response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (error) {
    const message =
      error.name === 'AbortError'
        ? 'The server took too long to answer. Check that it is running.'
        : `Network request failed. Is the server running at ${BASE_URL}, and are both devices on the same Wi-Fi?`;
    throw new ApiError(message, 0);
  } finally {
    clearTimeout(timer);
  }

  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { message: text };
  }

  if (!response.ok) {
    // Expired or invalid token: log the user out (but not for a failed login attempt).
    if (response.status === 401 && token && onUnauthorized) onUnauthorized();
    throw new ApiError(data?.message || `Request failed (${response.status})`, response.status, data);
  }
  return data;
}

export const api = {
  get: (path, options) => request(path, { ...options, method: 'GET' }),
  post: (path, body, options) => request(path, { ...options, method: 'POST', body }),
  put: (path, body, options) => request(path, { ...options, method: 'PUT', body }),
  patch: (path, body, options) => request(path, { ...options, method: 'PATCH', body }),
  delete: (path, options) => request(path, { ...options, method: 'DELETE' }),
};

export default api;
