import { type ReactNode } from 'react';
import type { AdminItem, Page } from '@snh/contracts/admin';
import { SourceBadges, StatusTag } from './DataBadges';

export function Icon({ name, size = 20 }: { name: string; size?: number }) {
  const paths: Record<string, ReactNode> = {
    leaf: (
      <>
        <path d="M19 4C9 2 3 8 6 15s13 3 13-11Z" />
        <path d="m5 20 10-11" />
      </>
    ),
    overview: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="2" />
        <rect x="14" y="3" width="7" height="7" rx="2" />
        <rect x="3" y="14" width="7" height="7" rx="2" />
        <rect x="14" y="14" width="7" height="7" rx="2" />
      </>
    ),
    review: (
      <>
        <rect x="5" y="4" width="14" height="17" rx="3" />
        <path d="M9 3h6v4H9zm0 12 2 2 4-5" />
      </>
    ),
    content: (
      <>
        <path d="M4 6h16M4 12h16M4 18h10" />
        <circle cx="19" cy="18" r="2" />
      </>
    ),
    trash: (
      <>
        <path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7" />
      </>
    ),
    reports: (
      <>
        <path d="m12 3 10 18H2L12 3Z" />
        <path d="M12 9v5m0 3v.1" />
      </>
    ),
    controls: (
      <>
        <path d="M4 7h16M4 17h16" />
        <circle cx="9" cy="7" r="3" />
        <circle cx="16" cy="17" r="3" />
      </>
    ),
    audit: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v6l4 2" />
      </>
    ),
    logout: (
      <>
        <path d="M10 4H4v16h6m5-13 5 5-5 5m-6-5h11" />
      </>
    ),
    arrow: <path d="m9 5 7 7-7 7" />,
    database: (
      <>
        <ellipse cx="12" cy="5" rx="8" ry="3" />
        <path d="M4 5v14c0 4 16 4 16 0V5M4 12c0 4 16 4 16 0" />
      </>
    ),
    backup: (
      <>
        <path d="M4 4h16v16H4zM8 4v6h8V4M8 20v-6h8v6" />
      </>
    ),
    close: <path d="m6 6 12 12M6 18 18 6" />,
    search: (
      <>
        <circle cx="10" cy="10" r="6" />
        <path d="m15 15 5 5" />
      </>
    ),
    check: <path d="m5 12 4 4L19 6" />,
    refresh: (
      <>
        <path d="M20 8a8 8 0 1 0 0 9M20 3v6h-6" />
      </>
    ),
  };
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name] ?? paths.leaf}
    </svg>
  );
}

export function Badge({ status }: { status: string }) {
  return <StatusTag status={status} />;
}

export function RecordSource({ row }: { row: AdminItem }) {
  return (
    <SourceBadges
      context={row.target}
      identity={
        row.provenance?.origin === 'user' || row.ownerRef
          ? {
              kind: row.authorUsername ? 'account' : 'anonymous',
              username: row.authorUsername,
            }
          : undefined
      }
      provenance={
        row.provenance ?? {
          origin: row.seed ? 'seed' : row.ownerRef ? 'user' : 'unknown',
          adminEdited: false,
          editedAt: null,
        }
      }
    />
  );
}

export function authorLabel(ref: string, username?: string) {
  return username ? `账号 ${username} · 身份 ${ref}` : `匿名 ${ref}`;
}

export function Empty({
  children = '暂时没有需要处理的内容',
}: {
  children?: ReactNode;
}) {
  return (
    <div className="empty">
      <span className="empty-mark">
        <Icon name="leaf" size={30} />
      </span>
      <p>{children}</p>
    </div>
  );
}

export function Loading({
  compact = false,
  label = '正在读取',
}: { compact?: boolean; label?: string } = {}) {
  return (
    <span
      className={`admin-loading${compact ? ' admin-loading-compact' : ''}`}
      role="status"
    >
      <svg
        viewBox="0 0 120 80"
        aria-hidden="true"
        fill="none"
        strokeLinecap="round"
      >
        <ellipse cx="60" cy="71" rx="31" ry="3" fill="#799e95" opacity=".1" />
        {[0, 1, 2].map((n) => (
          <g className={`admin-load-paper admin-load-paper-${n}`} key={n}>
            <rect
              x={31 + n * 8}
              y={15 - n * 5}
              width="48"
              height="51"
              rx="7"
              fill={['#edf3f0', '#f6f3e9', '#fff'][n]}
              stroke="#bdd0c7"
            />
            <path
              d={`M${41 + n * 8} ${29 - n * 5}h21m-21 7h27m-27 7h16`}
              stroke="#9cb8af"
              strokeWidth="1.5"
            />
          </g>
        ))}
        <path
          className="admin-load-spark"
          d="m92 12 2 6 6 2-6 2-2 6-2-6-6-2 6-2Z"
          fill="#b8c7ab"
        />
      </svg>
      <span>
        {label}
        <span className="admin-load-dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
      </span>
    </span>
  );
}

export function ErrorMessage({ children }: { children: ReactNode }) {
  return (
    <p className="error" role="alert">
      {children}
    </p>
  );
}

export function Pager({
  data,
  onPage,
  disabled = false,
}: {
  data: Page<unknown>;
  onPage: (p: number) => void;
  disabled?: boolean;
}) {
  const totalPages = Math.max(1, Math.ceil(data.total / data.limit));
  return (
    <div className="pager">
      <span>共 {data.total} 条</span>
      <div>
        <button
          disabled={disabled || data.page <= 1}
          onClick={() => onPage(data.page - 1)}
          aria-label="上一页"
        >
          ‹
        </button>
        <span>
          {data.page} / {totalPages}
        </span>
        <button
          disabled={disabled || data.page >= totalPages}
          onClick={() => onPage(data.page + 1)}
          aria-label="下一页"
        >
          ›
        </button>
      </div>
    </div>
  );
}
