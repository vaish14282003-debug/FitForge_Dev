import { fetchWithWake } from "./wake";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: { field: string; message: string }[],
  ) {
    super(message);
  }
}

let refreshing: Promise<boolean> | null = null;

// Single-flight: many requests can 401 at once when the access token expires,
// but the refresh token is single-use, so only one refresh call may go out.
function refreshSession() {
  refreshing ??= fetchWithWake("/api/auth/refresh", { method: "POST" })
    .then((res) => res.ok)
    .catch(() => false)
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

type Options = { method?: string; body?: unknown };

async function send(path: string, { method = "GET", body }: Options) {
  // File uploads go as multipart; the browser sets that content type with its boundary.
  if (body instanceof FormData) return fetchWithWake(`/api${path}`, { method, body });
  return fetchWithWake(`/api${path}`, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

export async function api<T>(path: string, options: Options = {}): Promise<T> {
  let res = await send(path, options);

  // A failed login is also a 401; refreshing there would be pointless.
  const canRefresh = !path.startsWith("/auth/") || path === "/auth/me";
  if (res.status === 401 && canRefresh && (await refreshSession())) {
    res = await send(path, options);
  }

  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiError(res.status, data?.message ?? fallbackMessage(res.status), data?.details);
  }
  return data as T;
}

// The API always answers errors with a JSON message. A server error without one came from the
// website's /api proxy: the API itself couldn't be reached (not started, crashed, or redeploying).
export function fallbackMessage(status: number) {
  if (status < 500) return "Something went wrong";
  return process.env.NODE_ENV === "development"
    ? "Can't reach the FitForge API. Start it with: cd backend && npm run dev"
    : "Can't reach the FitForge server right now. Please try again in a moment.";
}
