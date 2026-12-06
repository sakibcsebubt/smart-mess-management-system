export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

export async function api<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const isForm = body instanceof FormData;
  let response: Response;
  try {
    response = await fetch(`/api/${path}`, {
      method,
      headers: body && !isForm ? { "Content-Type": "application/json" } : undefined,
      body: isForm ? body : body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, "offline", "Could not reach the server. Check your connection.");
  }
  const text = await response.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    // Not JSON. The status code decides what happens next.
  }
  if (response.ok) return data as T;

  if (response.status === 401 && path !== "auth/login") window.location.assign("/login");
  const problem = data as { title?: string; code?: string } | null;
  throw new ApiError(response.status, problem?.code ?? "error", problem?.title ?? "Something went wrong. Please try again.");
}

/** Builds a query string and leaves out empty values. */
export const query = (path: string, values: Record<string, string | number | null | undefined>) => {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) if (value !== null && value !== undefined && value !== "") search.set(key, String(value));
  return search.size ? `${path}?${search}` : path;
};
