const ADMIN_BASE_URL = (
  import.meta.env.VITE_ADMIN_API_BASE_URL ||
  "http://localhost:5000/api/v1/admin"
).replace(/\/+$/, "");
const API_BASE_URL = ADMIN_BASE_URL.replace(/\/admin$/, "");

export type ApiResponse<T = unknown> = {
  success: boolean;
  message?: string;
  data?: T;
  error?: string;
  pagination?: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNext?: boolean;
    hasPrev?: boolean;
  };
};

async function request<T>(
  baseUrl: string,
  path: string,
  token: string | null,
  options: RequestInit = {},
): Promise<ApiResponse<T>> {
  const headers = new Headers(options.headers);
  if (options.body != null && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers,
  });
  const responseText = await response.text();
  let body: ApiResponse<T>;

  try {
    body = responseText
      ? (JSON.parse(responseText) as ApiResponse<T>)
      : { success: response.ok };
  } catch {
    throw new Error(
      `The server returned an invalid response (HTTP ${response.status}).`,
    );
  }

  if (!response.ok || body.success === false) {
    throw new Error(
      body.message || body.error || `Request failed (HTTP ${response.status}).`,
    );
  }

  return body;
}

export function adminApi<T = unknown>(
  path: string,
  options: RequestInit = {},
): Promise<ApiResponse<T>> {
  return request(
    ADMIN_BASE_URL,
    path,
    localStorage.getItem("paymint_admin_token"),
    options,
  );
}

export function referenceApi<T = unknown>(
  path: string,
): Promise<ApiResponse<T>> {
  return request(API_BASE_URL, path, null);
}
