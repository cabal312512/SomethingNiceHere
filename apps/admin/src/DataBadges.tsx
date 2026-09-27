import type { RecordProvenance } from '@snh/contracts/admin';
import './data-badges.css';

export function SourceBadges({
  provenance,
  context = 'content',
}: {
  provenance: RecordProvenance;
  context?: string;
}) {
  const label = {
    seed: '初始内容',
    admin: '后台添加',
    user:
      context === 'content' || context === 'receipt' || context === 'borrows'
        ? '用户投稿'
        : '访客产生',
    system: '系统生成',
    test: '测试数据',
    unknown: '来源未记录',
  }[provenance.origin];
  return (
    <span className="source-tags">
      <span
        className={`data-tag source-${provenance.origin}`}
        title={
          provenance.origin === 'user'
            ? '来自访客身份；不代表已验证真实人数或排除浏览器测试。'
            : undefined
        }
      >
        {label}
      </span>
      {provenance.adminEdited && (
        <span
          className="data-tag source-edited"
          title={`原始来源保留。最近后台编辑：${provenance.editedAt ? new Date(provenance.editedAt).toLocaleString('zh-CN') : '时间未记录'}`}
        >
          后台修改
        </span>
      )}
    </span>
  );
}
const statuses: Record<string, string> = {
  pending: '待审核',
  published: '已发布',
  rejected: '已拒绝',
  hidden: '已隐藏',
  deleted: '已删除',
  open: '未处理',
  resolved: '已处理',
};
export function StatusTag({
  status,
  raw = false,
}: {
  status: string;
  raw?: boolean;
}) {
  return (
    <span className={`data-tag status-${status}`} title={status}>
      {statuses[status] ?? status}
      {raw && statuses[status] && <small>{status}</small>}
    </span>
  );
}
