import { reviewLabels } from './review-labels';
import type { AdminAction } from '@snh/contracts/admin';

export const names = {
  borrow: '借我十分钟',
  found: '今天捡到了什么',
  patch: '快乐补丁',
  letter: '以后有人会遇见',
};

export const languageNames = {
  zh: '中文',
  en: '英文',
  ja: '日文',
  ko: '韩文',
  other: '其他',
};

export const statuses = {
  pending: '待审核',
  published: '已发布',
  rejected: '已拒绝',
  hidden: '已隐藏',
  deleted: '已删除',
};

export const actions: Record<AdminAction, string> = {
  approve: '通过',
  reject: '拒绝',
  hide: '隐藏',
  restore: '恢复发布',
  delete: '移到回收站',
  review: '标记待审',
};

export const allowed: Record<AdminAction, string[]> = {
  approve: ['pending'],
  reject: ['pending', 'published', 'hidden'],
  hide: ['published', 'pending'],
  restore: ['hidden', 'rejected', 'deleted'],
  delete: ['pending', 'published', 'hidden', 'rejected'],
  review: ['published', 'hidden', 'rejected'],
};

export const labels: Record<string, string> = {
  'auto.approve': '规则复查通过',
  'auto.hold': '规则复查转待审',
  'auto.rescan': '更新规则提示',
  'login.succeeded': '登录管理台',
  'login.failed': '登录失败',
  logout: '退出登录',
  'sessions.revoke': '撤销所有会话',
  'controls.update': '更新运营开关',
  'feature.toggle': '调整功能开放状态',
  'database.insert': '数据库新增记录',
  'database.update': '数据库编辑记录',
  'database.delete': '数据库移入回收站',
  'database.restore': '数据库恢复发布',
  'report.ignore': '忽略举报',
  'report.hide': '隐藏并处理举报',
  'report.reject': '拒绝并处理举报',
  'report.restore': '恢复并处理举报',
  'report.review': '转待审并处理举报',
  ...actions,
};

export const flags = reviewLabels;

export const date = (value: number) =>
  value
    ? new Intl.DateTimeFormat('zh-CN', {
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).format(value)
    : '时间未记录';

export const fullDate = (value: number) =>
  value
    ? new Date(value).toLocaleString('zh-CN', { hour12: false })
    : '时间未记录';
