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
  USERNAME_UNAVAILABLE: '这个用户名已经存在，请换一个。',
  INVALID_CREDENTIALS: '用户名或密码不正确。',
  CAPTCHA_INVALID: '验证码不正确或已失效，请输入新的验证码。',
  ADMIN_SESSION_EXPIRED: '登录已过期，请重新登录。',
  VERSION_CONFLICT: '这条记录刚刚发生了变化，已重新读取。请确认后再操作。',
  INVALID_TRANSITION: '当前状态不能执行此操作，请刷新后重试。',
  RATE_LIMITED: '操作太频繁，请稍后再试。',
  CSRF_DENIED: '会话校验失败，请重新登录。',
  ORIGIN_DENIED: '访问地址与服务器配置不一致。',
  FORBIDDEN: '当前账户没有此权限。',
  INVALID_INPUT: '请检查填写的内容。',
  CANVAS_CHANGED: '画布已被整理或恢复，请刷新后再操作。',
  CANVAS_TEXT_REJECTED: '文字未通过即时检查，修改后再保存。',
  CANVAS_FULL: '作品数量达到上限，请先整理画布。',
  NOT_FOUND: '这条内容已不存在。',
  READ_ONLY_TABLE: '这张表由系统维护，不允许此操作。',
  PROTECTED_FIELD: '包含受保护的字段，修改已拒绝。',
  DATABASE_UNAVAILABLE: '当前没有连接 PostgreSQL 数据库。',
  CONTENT_REQUIRES_REVIEW: '资料中含有需要审核的内容，未保存。',
  TAG_EXISTS: '同分类的标签已存在，请搜索现有标签。',
  PROTECTED_TAG: '预设标签不能删除，可将其隐藏。',
  TAG_RISK_CONFIRMATION: '该标签含有自动检查提示，请人工确认风险后再发布。',
  IMPACT_CHANGED: '关联数据已变化，尚未删除。请重新预览影响后再确认。',
  IMPACT_REQUIRED: '请先预览影响，再确认操作。',
  USERNAME_TAKEN: '这个用户名已被使用。',
  ACCOUNT_EXISTS: '这个用户名已被使用。',
  IDENTITY_HAS_ACCOUNT:
    '这个数据身份关联注册账号，请从“注册账号”表删除，并选择保留或连带删除数据。',
  INVALID_OWNER:
    '这个归属身份不存在，或已经合并停用。请从身份数据表选择有效 ID。',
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
