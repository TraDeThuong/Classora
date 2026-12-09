import { createAuthClient } from "better-auth/client";

/** Better Auth client: sign-up, sign-in, Google, sign-out. Talks to /api/auth. */
export const authClient = createAuthClient({
  baseURL: window.location.origin,
});

type Body = FormData | object | undefined;

/**
 * Calls our API (same origin; Vite proxies /api in dev, Vercel serves it in
 * production). The session cookie is sent automatically. Throws the API's
 * error message so React Query and toasts can show it.
 */
export async function api<T>(
  path: string,
  options: { method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"; body?: Body } = {},
): Promise<T> {
  const { method = "GET", body } = options;
  const isForm = body instanceof FormData;

  const response = await fetch(`/api${path}`, {
    method,
    credentials: "same-origin",
    headers: body && !isForm ? { "Content-Type": "application/json" } : undefined,
    body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
  });

  if (response.status === 204) return undefined as T;

  const data: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      data && typeof data === "object" && "error" in data && typeof data.error === "string"
        ? data.error
        : `Request failed (${response.status})`;
    throw new Error(message);
  }

  return data as T;
}

/** Builds "?a=1&b=2", skipping empty values. */
export function query(params: Record<string, string | number | undefined>) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : "";
}
