let csrf = '';
export function setCsrf(value: string) {
  csrf = value;
}
export class AdminError extends Error {
  constructor(public code: string) {
    super(code);
  }
}
export const messages: Record<string, string> = {
  INVALID_CREDENTIALS: '用户名或密码不正确。',
  ADMIN_SESSION_EXPIRED: '登录已过期，请重新登录。',
  VERSION_CONFLICT: '这条记录刚刚发生了变化，已重新读取。请确认后再操作。',
  INVALID_TRANSITION: '当前状态不能执行此操作，请刷新后重试。',
  RATE_LIMITED: '操作太频繁，请稍后再试。',
  CSRF_DENIED: '会话校验失败，请重新登录。',
  ORIGIN_DENIED: '访问地址与服务器配置不一致。',
  FORBIDDEN: '当前账户没有此权限。',
  INVALID_INPUT: '请检查填写的内容。',
  NOT_FOUND: '这条内容已不存在。',
  READ_ONLY_TABLE: '这张表由系统维护，不允许此操作。',
  PROTECTED_FIELD: '包含受保护的字段，修改已拒绝。',
  DATABASE_UNAVAILABLE: '当前没有连接 PostgreSQL 数据库。',
  CONTENT_REQUIRES_REVIEW: '资料中含有需要审核的内容，未保存。',
};
export function explain(error: unknown) {
  return error instanceof AdminError
    ? (messages[error.code] ?? '操作未完成，请稍后重试。')
    : '连接失败，请检查网络后重试。';
}
export async function request<T>(
  path: string,
  options: { method?: string; body?: unknown; signal?: AbortSignal } = {},
): Promise<T> {
  const response = await fetch(`/api/admin${path}`, {
    method: options.method ?? 'GET',
    credentials: 'same-origin',
    cache: 'no-store',
    headers: {
      ...(options.body !== undefined
        ? { 'Content-Type': 'application/json' }
        : {}),
      ...(options.method && options.method !== 'GET'
        ? { 'X-CSRF-Token': csrf }
        : {}),
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    signal: options.signal,
  });
  const data = await response.json();
  if (!response.ok) {
    const code = data?.error?.code ?? 'INTERNAL_ERROR';
    if (code === 'ADMIN_SESSION_EXPIRED' || code === 'CSRF_DENIED')
      window.dispatchEvent(new Event('admin-session-expired'));
    throw new AdminError(code);
  }
  return data as T;
}
