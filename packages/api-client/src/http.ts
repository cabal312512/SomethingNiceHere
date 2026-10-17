export class ApiError extends Error {
  constructor(
    public code: string,
    public status = 0,
  ) {
    super(code);
    this.name = 'ApiError';
  }
}
export async function read<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const data = (await response.json().catch(() => null)) as {
      error?: { code?: string };
    } | null;
    throw new ApiError(
      data?.error?.code ??
        (response.status === 400 ? 'INVALID_INPUT' : 'REQUEST_FAILED'),
      response.status,
    );
  }
  return response.json() as Promise<T>;
}

export type JsonRequestOptions = {
  method?: string;
  body?: unknown;
  headers?: Record<string, string>;
  keepalive?: boolean;
  signal?: AbortSignal;
};
export async function requestJson<T>(
  path: string,
  options: JsonRequestOptions = {},
): Promise<T> {
  const { body, headers, ...init } = options;
  const response = await fetch('/api/' + path, {
    credentials: 'same-origin',
    ...init,
    headers: {
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return read<T>(response);
}
