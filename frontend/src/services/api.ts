const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || (import.meta.env.DEV ? "http://localhost:8000/api/v1" : "/api/v1")).replace(/\/$/, "");

export class ApiError extends Error {
  status: number;
  payload: unknown;
  constructor(message: string, status: number, payload: unknown) {
    super(message); this.name = "ApiError"; this.status = status; this.payload = payload;
  }
}
type RequestOptions = Omit<RequestInit, "body"> & { body?: unknown };
let csrfToken: string | null = null;

function readCookie(name: string): string | null {
  const prefix = name + "=";
  const item = document.cookie.split("; ").find(value => value.startsWith(prefix));
  return item ? decodeURIComponent(item.slice(prefix.length)) : null;
}

async function ensureCsrf(): Promise<string> {
  const existing = readCookie("csrftoken") || csrfToken;
  if (existing) { csrfToken = existing; return existing; }
  const response = await fetch(`${API_BASE_URL}/auth/csrf/`, { credentials: "include", headers: { Accept: "application/json" } });
  if (!response.ok) throw new ApiError("Could not initialize secure session.", response.status, null);
  const payload = await response.json() as { csrfToken?: string };
  csrfToken = readCookie("csrftoken") || payload.csrfToken || null;
  if (!csrfToken) throw new ApiError("Could not initialize CSRF protection.", 500, null);
  return csrfToken;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set("Accept", "application/json");
  const method = (options.method || "GET").toUpperCase();
  if (!["GET", "HEAD", "OPTIONS", "TRACE"].includes(method)) {
    headers.set("X-CSRFToken", await ensureCsrf());
  }
  let body: BodyInit | undefined;
  if (options.body !== undefined) {
    headers.set("Content-Type", "application/json");
    body = JSON.stringify(options.body);
  }
  const response = await fetch(`${API_BASE_URL}/${path.replace(/^\//, "")}`, {
    ...options, method, headers, body, credentials: "include",
  });
  const contentType = response.headers.get("content-type") ?? "";
  const payload = contentType.includes("application/json") ? await response.json() : await response.text();
  if (typeof payload === "object" && payload !== null && "csrfToken" in payload) {
    csrfToken = String((payload as { csrfToken: unknown }).csrfToken);
  }
  if (!response.ok) {
    const message = typeof payload === "object" && payload !== null && "detail" in payload
      ? String((payload as { detail: unknown }).detail)
      : `Request failed with status ${response.status}`;
    if (response.status === 401 || message === "Authentication credentials were not provided.") {
      csrfToken = null;
      window.dispatchEvent(new Event("session-expired"));
    }
    throw new ApiError(message, response.status, payload);
  }
  return payload as T;
}

export type HealthResponse = { status: "ok" };
export function getApiHealth() { return apiRequest<HealthResponse>("health/"); }

export async function apiDownload(path: string): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/${path.replace(/^\//, "")}`, {
    credentials: "include",
    // DRF rejects "text/csv" with 406 before the view runs.
    headers: { Accept: "*/*" },
  });
  if (!response.ok) {
    const contentType = response.headers.get("content-type") ?? "";
    const payload = contentType.includes("application/json") ? await response.json() : await response.text();
    const message = typeof payload === "object" && payload !== null && "detail" in payload
      ? String((payload as { detail: unknown }).detail)
      : `Export failed with status ${response.status}`;
    throw new ApiError(message, response.status, payload);
  }
  const blob = await response.blob();
  const disposition = response.headers.get("content-disposition") ?? "";
  const filename = disposition.match(/filename="([^"]+)"/)?.[1] ?? "sales-export.csv";
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Safari can cancel the download if the URL is revoked immediately.
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Follows pagination so lists are never silently cut off. */
export async function apiList<T>(path: string): Promise<T[]> {
  const rows: T[] = [];
  const joiner = path.includes("?") ? "&" : "?";
  for (let page = 1; ; page += 1) {
    const data = await apiRequest<{ results: T[]; next: string | null }>(`${path}${joiner}page_size=200&page=${page}`);
    rows.push(...data.results);
    if (!data.next) return rows;
  }
}

export function errorMessage(error: unknown, fallback = "Something went wrong. Try again."): string {
  if (error instanceof ApiError && typeof error.payload === "object" && error.payload !== null) {
    const collect = (value: unknown): string[] =>
      typeof value === "string" ? [value] : value && typeof value === "object" ? Object.values(value).flatMap(collect) : [];
    return collect(error.payload).join(" ") || fallback;
  }
  if (error instanceof TypeError) return "Cannot reach the server. Check the internet connection and try again.";
  return error instanceof Error ? error.message : fallback;
}
