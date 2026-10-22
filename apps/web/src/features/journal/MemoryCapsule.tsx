import { LoadingState } from '../../components/LoadingState';
import { elementPoint } from '../../lib/element-space';
import { rateLimitText } from '../../lib/rate-limit-copy';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { objectHealth } from '@snh/contracts/entity-attributes';
import type { Locale } from '@snh/contracts';
import { ApiError, api } from '@snh/api-client';
import {
  companionCatalog,
  collectibleCompanionKinds,
  emptyHabitat,
  normalizeHabitatState,
  habitatRecordSchema,
  type HabitatRecord,
  type HabitatState,
} from '@snh/contracts/companions';
import { CompanionArt } from '../companions/CompanionArt';
import { HabitatArt, CapsuleShell } from '../companions/HabitatArt';
import { HabitatWorld, type HabitatEntity } from '../companions/habitat-world';
import { Icon } from '../../components/Icon';
import { FeatureGate } from '../../components/FeatureGate';
import { localDay } from './copy';
import '../companions/companions.css';
import '../companions/companion-chat.css';
const copy = {
  zh: {
    title: '扭蛋',
    draw: '转动扭蛋机',
    reroll: '全部重置',
    empty: '转一下，看看是谁',
    hint: '点一下 · 拖一拖',
    past: '这一天的小伙伴',
    loading: '正在打开',
    error: '暂时没连上，点此重试',
    conflict: '另一处已更新，正在同步',
    login: '试玩中',
    count: '陪伴位',
    full: '今天的 5 位伙伴都到了',
    saved: '已保存',
    intro: '小伙伴介绍',
  },
  en: {
    title: 'Capsules',
    draw: 'Turn the capsule machine',
    reroll: 'Reset all',
    empty: 'Turn it and meet someone',
    hint: 'Tap · drag',
    past: 'Companions from this day',
    loading: 'Opening',
    error: 'Connection failed. Retry',
    conflict: 'Syncing changes from another page',
    login: 'Trying it out',
    count: 'Companion slots',
    full: 'All 5 companions are here',
    saved: 'Saved',
    intro: 'About this companion',
  },
  ja: {
    title: 'ガチャ',
    draw: 'ガチャを回す',
    reroll: 'すべてリセット',
    empty: '回して出会おう',
    hint: 'タップ・ドラッグ',
    past: 'この日の仲間',
    loading: '開いています',
    error: '接続できません。再試行',
    conflict: '別の画面の変更を同期中',
    login: 'お試し中',
    count: '仲間の枠',
    full: '今日の5人がそろいました',
    saved: '保存済み',
    intro: '仲間の紹介',
  },
  ko: {
    title: '캡슐',
    draw: '캡슐 기계 돌리기',
    reroll: '모두 초기화',
    empty: '돌려서 만나 보세요',
    hint: '톡 · 드래그',
    past: '이날의 친구',
    loading: '여는 중',
    error: '연결 실패. 다시 시도',
    conflict: '다른 페이지의 변경 동기화 중',
    login: '체험 중',
    count: '친구 자리',
    full: '오늘의 친구 5명이 모두 왔어요',
    saved: '저장됨',
    intro: '친구 소개',
  },
};
const translations = {
  calculator: ['Dian', '静かな計算機', '조용한 계산기'],
  pudding: ['Pudding', 'のんびり、甘えん坊', '느긋하고 다정해요'],
  ember: ['Ember', '元気いっぱい', '활발하고 가만있지 못해요'],
  cloud: ['Mallow', 'やさしい空想家', '온화하고 멍때리기를 좋아해요'],
  pebble: ['Tuan', 'しっかり者の兄', '듬직한 형'],
  tide: ['Yuan', 'いたずら好きの弟', '장난꾸러기 동생'],
  moss: ['Mushroom', '静かな日なた好き', '조용하고 햇볕을 좋아해요'],
  plum: ['Berry', '照れ屋できれい好き', '수줍고 깔끔해요'],
  comet: ['Comet', '冒険好き', '모험을 좋아해요'],
  lantern: ['Clementine', '明るい夜ふかし', '밝은 올빼미'],
  sprout: ['Sprout', '好奇心いっぱい、自由', '호기심 많고 자유로워요'],
} as const;
const personalities = {
  calculator: 'Serious · hovering',
  sprout: 'Curious · free',
  pudding: 'Slow · affectionate',
  ember: 'Energetic · restless',
  cloud: 'Gentle · dreamy',
  pebble: 'Big brother · steady',
  tide: 'Little brother · playful',
  moss: 'Quiet · sunny',
  plum: 'Shy · tidy',
  comet: 'Clever · adventurous',
  lantern: 'Cheerful · nocturnal',
};
const calculatorDescriptions = {
  zh: '这是一个计算器。',
  en: 'This is a calculator.',
  ja: 'これは電卓です。',
  ko: '이것은 계산기예요.',
};
function guestDraw(state: HabitatState, count = 1): HabitatState {
  const next = normalizeHabitatState(state);
  for (let i = 0; i < count; i++) {
    if (next.draws >= 5) break;
    const pool = collectibleCompanionKinds.filter(
      (k) => !next.members.some((m) => m.kind === k),
    );
    let n =
      Math.random() * pool.reduce((s, k) => s + companionCatalog[k].weight, 0);
    const kind =
      pool.find((k) => (n -= companionCatalog[k].weight) < 0) ?? 'lantern';
    next.members.push({
      id: crypto.randomUUID(),
      kind,
      hp: companionCatalog[kind].hp,
      x: 350 + next.draws * 65,
      y: 780,
      angle: 0,
    });
    next.draws++;
  }
  return next;
}
function Machine({
  remaining,
  busy,
  disabled,
  onDraw,
  label,
  health = objectHealth.machine,
}: {
  remaining: number;
  busy: boolean;
  disabled: boolean;
  onDraw: () => void;
  label: string;
  health?: number;
}) {
  return (
    <div className={`habitat-machine ${busy ? 'is-turning' : ''}`}>
      <svg
        className="capsule-machine-svg"
        viewBox="0 0 120 160"
        fill="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="habitat-glass" x1=".1" y1="0" x2=".9" y2="1">
            <stop stopColor="#f2fff5" stopOpacity=".6" />
            <stop offset=".5" stopColor="#c1f8ee" stopOpacity=".12" />
            <stop offset="1" stopColor="#72cfc4" stopOpacity=".4" />
          </linearGradient>
          <linearGradient id="habitat-porcelain" x1="0" y1="0" x2="1" y2="1">
            <stop stopColor="#f0f9dc" />
            <stop offset=".45" stopColor="#c9e3c0" />
            <stop offset="1" stopColor="#87bda8" />
          </linearGradient>
        </defs>
        <path
          d="M13 75V44Q13 9 59 8Q107 9 107 44V75Q103 89 60 91Q17 89 13 75Z"
          fill="url(#habitat-glass)"
          stroke="#f1fff1"
          strokeWidth="1.6"
        />
        {Array.from({ length: remaining }, (_, i) => (
          <g
            className="habitat-bowl-ball"
            key={i}
            transform={`translate(${[29, 56, 79, 39, 65][i]} ${[63, 65, 60, 36, 34][i]})`}
          >
            <svg x="-17" y="-17" width="34" height="34">
              <CapsuleShell
                color={
                  ['#99cdb9', '#edcd7b', '#b2afe2', '#efa9a0', '#8fcfe0'][i]
                }
              />
            </svg>
          </g>
        ))}
        <path
          d="M22 37Q23 20 43 16"
          stroke="#fff"
          strokeWidth="4"
          strokeLinecap="round"
          opacity=".7"
        />
        <path
          d="M98 41v21"
          stroke="#fff"
          strokeWidth="2.5"
          strokeLinecap="round"
          opacity=".3"
        />
        <path
          d="M13 80Q60 91 107 80L113 131Q115 147 99 149H21Q5 147 7 132Z"
          fill="url(#habitat-porcelain)"
          stroke="#f4ffed"
          strokeWidth="1.7"
        />
        <path
          d="M16 87Q60 97 104 87"
          stroke="#86b7a1"
          strokeWidth="2"
          opacity=".5"
        />
        <path d="M18 138h84" stroke="#f7ffe5" strokeWidth="2" opacity=".6" />
        <rect
          x="39"
          y="124"
          width="42"
          height="18"
          rx="8"
          fill="#74a89a"
          stroke="#eaffdc"
          strokeWidth="1.5"
        />
        <path
          d="M46 127h28"
          stroke="#447f76"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        <circle cx="20" cy="105" r="2" fill="#f7f4c2" />
        <circle cx="100" cy="105" r="2" fill="#f7f4c2" />
        <path
          d="M15 151h90"
          stroke="#c7e2bc"
          strokeWidth="5"
          strokeLinecap="round"
        />
        <g strokeLinejoin="round">
          <path
            d="M51 12v-2q0-2 3-2h12q3 0 3 2v2"
            fill="#a9c5ad"
            stroke="#f3f6d0"
            strokeWidth="1.3"
          />
          <ellipse
            className="habitat-machine-eyelet"
            cx="60"
            cy="4"
            rx="4"
            ry="5"
            fill="#cee6bc"
            stroke="#7ea68e"
            strokeWidth="1.6"
          />
          <ellipse
            cx="60"
            cy="3.7"
            rx="2"
            ry="2.8"
            fill="#c6eee054"
            stroke="#faffdb"
            strokeWidth=".7"
          />
          <path
            d="M53 10.5h14"
            stroke="#f6ffdf"
            strokeWidth="1.3"
            strokeLinecap="round"
          />
        </g>
        {health < objectHealth.machine * 0.55 && (
          <path
            d="m37 33 7 12-5 9 8 10m33 31-8 10 6 9-7 13"
            stroke="#6baba18c"
            strokeWidth="1.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
      </svg>
      <button
        className="habitat-crank"
        aria-label={label}
        title={label}
        disabled={disabled}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          onDraw();
        }}
      >
        <svg viewBox="0 0 46 46" fill="none" aria-hidden="true">
          <circle
            cx="23"
            cy="23"
            r="21"
            fill="#d9e9c2"
            stroke="#f7ffe0"
            strokeWidth="1.6"
          />
          <circle
            cx="23"
            cy="23"
            r="16"
            fill="#a9cab1"
            stroke="#f5f6c6"
            strokeWidth="1"
          />
          <path
            d="M12 23h22"
            stroke="#f8edbf"
            strokeWidth="8"
            strokeLinecap="round"
          />
          <path
            d="M13 21h20"
            stroke="#fff7df"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle cx="23" cy="23" r="3" fill="#89ae9a" />
          <path
            d="m19 6 4-2 4 2"
            stroke="#91b7a0"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      </button>
    </div>
  );
}
export function MemoryCapsule({
  day,
  accountId,
  locale,
  disabled,
  writable,
  featureDisabled = false,
}: {
  day: string;
  accountId: string | null;
  locale: Locale;
  disabled: boolean;
  writable: boolean;
  featureDisabled?: boolean;
}) {
  const t = copy[locale],
    host = useRef<HTMLDivElement>(null),
    canvas = useRef<HTMLCanvasElement>(null),
    world = useRef<HabitatWorld | null>(null),
    record = useRef<HabitatRecord | null>(null),
    active = useRef(true),
    lock = useRef(false),
    dirty = useRef(false),
    epoch = useRef(0),
    pendingOperation = useRef<Promise<unknown> | null>(null);
  const [entities, setEntities] = useState<HabitatEntity[]>([]),
    [selected, setSelected] = useState<string | null>(null),
    [count, setCount] = useState(0),
    [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false),
    [hatching, setHatching] = useState(false),
    [error, setError] = useState(''),
    [retry, setRetry] = useState(0),
    [saved, setSaved] = useState(false);
  const currentDay = day === localDay(new Date()),
    guestKey = `snh-habitat-preview:${day}`;
  const saveRef = useRef<() => Promise<void>>(async () => {});
  const breakRef = useRef<() => Promise<void>>(async () => {});
  async function flush() {
    if (featureDisabled) return;
    const requestEpoch = epoch.current;
    if (lock.current) {
      dirty.current = true;
      return;
    }
    const snapshot = world.current?.capture(),
      current = record.current;
    if (!snapshot || !current || !currentDay) return;
    if (!accountId) {
      try {
        sessionStorage.setItem(
          guestKey,
          JSON.stringify({ ...current, state: snapshot }),
        );
      } catch {
        /* Storage is optional for guests. */
      }
      record.current = { ...current, state: snapshot };
      return;
    }
    if (!writable) return;
    lock.current = true;
    dirty.current = false;
    try {
      const operation = api.habitatAction(
        day,
        {
          action: 'sync',
          version: current.version < 0 ? null : current.version,
          offset: new Date().getTimezoneOffset(),
          state: snapshot,
        },
        accountId,
      );
      pendingOperation.current = operation;
      const next = await operation;
      if (active.current && requestEpoch === epoch.current) {
        record.current = next;
        setSaved(true);
      }
    } catch (err) {
      if (active.current && requestEpoch === epoch.current) {
        if (err instanceof ApiError && err.code === 'VERSION_CONFLICT') {
          setError(t.conflict);
          setRetry((v) => v + 1);
        } else setError(rateLimitText(err, locale) ?? t.error);
      }
    } finally {
      if (requestEpoch === epoch.current) {
        lock.current = false;
        pendingOperation.current = null;
      }
      if (dirty.current && active.current && requestEpoch === epoch.current) {
        dirty.current = false;
        void saveRef.current();
      }
    }
  }
  saveRef.current = flush;
  useEffect(() => {
    world.current?.setLocale(locale);
  }, [locale]);
  useEffect(() => {
    if (featureDisabled) world.current?.up(true);
  }, [featureDisabled]);
  useEffect(() => {
    epoch.current++;
    active.current = true;
    let cancelled = false;
    setLoading(true);
    setBusy(false);
    setSelected(null);
    setError('');
    setHatching(false);
    record.current = null;
    lock.current = false;
    const simulation = new HabitatWorld(
      host.current!,
      canvas.current!,
      setEntities,
      () => {
        dirty.current = true;
        void saveRef.current();
      },
      setSelected,
      setHatching,
      () => {
        void breakRef.current();
      },
      locale,
    );
    world.current = simulation;
    async function load() {
      try {
        let value = accountId ? await api.habitat(day, accountId) : null;
        if (!accountId) {
          try {
            const raw = sessionStorage.getItem(guestKey);
            if (raw) {
              const parsed = habitatRecordSchema.safeParse(JSON.parse(raw));
              if (parsed.success) value = parsed.data;
            }
          } catch {
            /* Invalid preview data is ignored. */
          }
        }
        if (cancelled) return;
        record.current = value ?? {
          id: crypto.randomUUID(),
          accountId: accountId ?? crypto.randomUUID(),
          day,
          state: emptyHabitat(),
          version: -1,
          updatedAt: Date.now(),
        };
        record.current.state = normalizeHabitatState(record.current.state);
        simulation.load(record.current.state);
        setCount(record.current.state.draws);
        setLoading(false);
        const first = record.current.state.members.find((m) => m.hp > 0);
        if (first) setSelected(first.id);
      } catch (err) {
        if (!cancelled) {
          setLoading(false);
          setError(rateLimitText(err, locale) ?? t.error);
        }
      }
    }
    void load();
    const hide = () => {
      if (document.visibilityState === 'hidden') void saveRef.current();
    };
    document.addEventListener('visibilitychange', hide);
    return () => {
      cancelled = true;
      if (accountId && writable && currentDay && !lock.current) {
        const snapshot = simulation.capture(),
          current = record.current;
        if (snapshot && current)
          void api
            .habitatAction(
              day,
              {
                action: 'sync',
                version: current.version < 0 ? null : current.version,
                offset: new Date().getTimezoneOffset(),
                state: snapshot,
              },
              accountId,
            )
            .catch(() => {});
      }
      active.current = false;
      document.removeEventListener('visibilitychange', hide);
      if (!accountId) {
        const snapshot = simulation.capture();
        if (snapshot && record.current)
          try {
            sessionStorage.setItem(
              guestKey,
              JSON.stringify({ ...record.current, state: snapshot }),
            );
          } catch {
            /* Optional guest storage. */
          }
      }
      simulation.dispose();
      world.current = null;
    };
  }, [day, accountId, retry]);
  async function draw(all = false) {
    const requestEpoch = epoch.current;
    if (
      disabled ||
      loading ||
      busy ||
      (hatching && !all) ||
      !currentDay ||
      (accountId && !writable) ||
      (!all && count >= 5)
    )
      return;
    setBusy(true);
    setSaved(false);
    setError('');
    if (!all) world.current?.beginDraw();
    try {
      await pendingOperation.current?.catch(() => {});
      if (lock.current || requestEpoch !== epoch.current) return;
      lock.current = true;
      const old = record.current!;
      let next: HabitatRecord;
      if (accountId) {
        const operation = api.habitatAction(
          day,
          {
            action: all ? 'reset' : 'draw',
            version: old.version < 0 ? null : old.version,
            offset: new Date().getTimezoneOffset(),
            ...(!all ? { state: world.current?.capture() ?? old.state } : {}),
          },
          accountId,
        );
        pendingOperation.current = operation;
        next = await operation;
      } else
        next = {
          ...old,
          version: Math.max(0, old.version + 1),
          state: all
            ? emptyHabitat()
            : guestDraw(world.current?.capture() ?? old.state),
          updatedAt: Date.now(),
        };
      if (!active.current || requestEpoch !== epoch.current) return;
      const previousIds = new Set(old.state.members.map((m) => m.id)),
        newMembers = next.state.members.filter((m) => !previousIds.has(m.id));
      record.current = next;
      setCount(next.state.draws);
      world.current!.load(
        next.state,
        newMembers.map((m) => m.id),
      );
      if (!all) world.current!.hatch(newMembers);
      else {
        setSelected(null);
        setHatching(false);
      }
      if (!accountId)
        try {
          sessionStorage.setItem(guestKey, JSON.stringify(next));
        } catch {
          /* Optional guest storage. */
        }
    } catch (err) {
      if (active.current && requestEpoch === epoch.current) {
        if (
          err instanceof ApiError &&
          (err.code === 'VERSION_CONFLICT' || err.code === 'COMPANION_LIMIT')
        ) {
          setError(t.conflict);
          setRetry((v) => v + 1);
        } else setError(rateLimitText(err, locale) ?? t.error);
      }
    } finally {
      if (requestEpoch === epoch.current) {
        world.current?.cancelDraw();
        lock.current = false;
        pendingOperation.current = null;
      }
      if (active.current && requestEpoch === epoch.current) setBusy(false);
    }
  }
  async function openMachine() {
    if (featureDisabled) return;
    const requestEpoch = epoch.current;
    setBusy(true);
    setError('');
    try {
      await pendingOperation.current?.catch(() => {});
      if (!active.current || requestEpoch !== epoch.current) return;
      lock.current = true;
      const old = record.current!,
        snapshot = world.current?.capture();
      if (!snapshot) return;
      let next: HabitatRecord;
      if (accountId && writable && currentDay) {
        const operation = api.habitatAction(
          day,
          {
            action: 'break-machine',
            version: old.version < 0 ? null : old.version,
            offset: new Date().getTimezoneOffset(),
            state: snapshot,
          },
          accountId,
        );
        pendingOperation.current = operation;
        next = await operation;
      } else
        next = {
          ...old,
          version: Math.max(0, old.version + 1),
          state: guestDraw(snapshot, 5 - snapshot.draws),
          updatedAt: Date.now(),
        };
      if (!active.current || requestEpoch !== epoch.current) return;
      const ids = new Set(old.state.members.map((m) => m.id)),
        members = next.state.members.filter((m) => !ids.has(m.id));
      record.current = next;
      setCount(next.state.draws);
      world.current!.load(
        next.state,
        members.map((m) => m.id),
      );
      world.current!.hatch(members, true);
      if (!accountId)
        try {
          sessionStorage.setItem(guestKey, JSON.stringify(next));
        } catch {
          /* Optional preview storage. */
        }
    } catch (err) {
      if (active.current && requestEpoch === epoch.current)
        setError(rateLimitText(err, locale) ?? t.error);
    } finally {
      if (requestEpoch === epoch.current) {
        lock.current = false;
        pendingOperation.current = null;
        if (active.current) setBusy(false);
      }
    }
  }
  breakRef.current = openMachine;
  const picked =
      entities.find((e) => e.id === selected && e.type === 'companion') ??
      entities.find((e) => e.type === 'companion'),
    member = picked?.member,
    definition = member ? companionCatalog[member.kind] : null;
  const pointer = (e: PointerEvent) => {
    return elementPoint(host.current!, e);
  };
  return (
    <FeatureGate
      as="section"
      locale={locale}
      disabled={featureDisabled}
      className={`j-card j-memory j-habitat ${hatching ? 'is-hatching' : ''}`}
      label={t.title}
    >
      <div className="j-card-label habitat-heading">
        <h2>{t.title}</h2>
        <span
          className="habitat-slot-count"
          aria-label={`${t.count} ${count}/5`}
        >
          {Array.from({ length: 5 }, (_, i) => (
            <i key={i} className={i < count ? 'is-filled' : ''} />
          ))}
        </span>
        <button
          className="habitat-reroll"
          aria-label={t.reroll}
          title={t.reroll}
          disabled={
            disabled ||
            loading ||
            busy ||
            !currentDay ||
            (!!accountId && !writable)
          }
          onClick={() => void draw(true)}
        >
          <Icon name="refresh" size={13} />
        </button>
      </div>
      <div
        className="habitat-stage"
        ref={host}
        onPointerDown={(e) => {
          if (e.button !== 0) return;
          const target = (e.target as Element).closest<HTMLElement>(
              '[data-habitat-entity]',
            ),
            id = target?.dataset.habitatEntity;
          if (!id) return;
          const p = pointer(e);
          world.current?.down(id, p.x, p.y);
          e.currentTarget.setPointerCapture(e.pointerId);
          e.preventDefault();
        }}
        onPointerMove={(e) => {
          const p = pointer(e);
          world.current?.move(p.x, p.y);
        }}
        onPointerUp={() => world.current?.up()}
        onPointerCancel={() => world.current?.up(true)}
        onLostPointerCapture={() => world.current?.up(true)}
      >
        <svg className="habitat-rope" aria-hidden="true">
          <circle
            cx="24%"
            cy="3"
            r="3"
            fill="#dbe7be"
            stroke="#faffdb"
            strokeWidth="1"
          />
          <path className="habitat-rope-shadow" />
          <path className="habitat-rope-cord" />
          <path className="habitat-rope-glint" />
          <circle className="habitat-rope-knot" r="1.6" />
        </svg>
        <div className="habitat-sunspot" aria-hidden="true" />
        <div className="habitat-hill hill-back" aria-hidden="true" />
        <div className="habitat-hill hill-front" aria-hidden="true" />
        <div className="habitat-ground" aria-hidden="true">
          <i />
          <i />
          <i />
        </div>
        <canvas className="habitat-effects" ref={canvas} aria-hidden="true" />
        {entities.map((entity) => (
          <div
            key={entity.id}
            ref={(node) => {
              world.current?.attach(entity.id, node);
            }}
            className={`habitat-entity entity-${entity.type} ${entity.member?.kind === 'sprout' ? 'is-legendary' : ''} ${entity.id === picked?.id ? 'is-selected' : ''}`}
            data-habitat-entity={entity.id}
            data-kind={
              entity.member?.kind ?? entity.object?.kind ?? entity.type
            }
            data-health={
              entity.member?.hp ?? entity.object?.hp ?? entity.health
            }
            style={{ width: entity.w, height: entity.h }}
            role={
              entity.type === 'capsule'
                ? undefined
                : entity.type === 'machine'
                  ? 'group'
                  : 'button'
            }
            tabIndex={entity.type === 'capsule' ? -1 : 0}
            aria-label={
              entity.member
                ? companionCatalog[entity.member.kind].name
                : entity.object
                  ? {
                      house: '小房子',
                      tree: '小树',
                      flower: '花朵',
                      piece: '碎片',
                    }[entity.object.kind]
                  : entity.type === 'machine'
                    ? '扭蛋机（可拖动）'
                    : undefined
            }
            onKeyDown={(e) => {
              if (
                [
                  ' ',
                  'Enter',
                  'ArrowLeft',
                  'ArrowRight',
                  'ArrowUp',
                  'ArrowDown',
                ].includes(e.key)
              ) {
                if ((e.target as Element).closest('.habitat-crank')) return;
                e.preventDefault();
                world.current?.nudge(entity.id, e.key);
              }
            }}
          >
            {entity.type === 'companion' ? (
              <CompanionArt
                kind={entity.member!.kind}
                expression={entity.expression}
                tone={entity.tone}
              />
            ) : entity.type === 'object' ? (
              <HabitatArt object={entity.object!} />
            ) : entity.type === 'capsule' ? (
              <CapsuleShell color={entity.color} />
            ) : (
              <Machine
                remaining={5 - count}
                health={entity.health}
                busy={busy || hatching}
                disabled={
                  disabled ||
                  loading ||
                  busy ||
                  hatching ||
                  count >= 5 ||
                  !currentDay ||
                  (!!accountId && !writable)
                }
                onDraw={() => void draw()}
                label={count >= 5 ? t.full : t.draw}
              />
            )}
          </div>
        ))}
        <div className="companion-dialogues">
          {entities
            .filter((entity) => entity.bubble)
            .map((entity) => (
              <span
                key={`${entity.id}-${entity.bubble}`}
                className="companion-chat"
                data-kind={entity.member?.kind}
                data-speaker={entity.id}
                ref={(node) => world.current?.bindBubble(entity.id, node)}
              >
                {entity.bubble}
              </span>
            ))}
        </div>
        <aside
          className={`habitat-profile ${loading ? 'is-loading' : ''} ${definition ? 'has-companion' : ''} ${definition?.rare ? 'is-rare' : ''}`}
          aria-label={t.intro}
          aria-live="polite"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <span className="habitat-profile-clip" aria-hidden="true" />
          {definition && member ? (
            <>
              <div className="habitat-profile-art">
                <CompanionArt
                  kind={member.kind}
                  expression={picked?.expression}
                  tone={picked?.tone}
                />
              </div>
              <strong>
                {locale === 'zh'
                  ? definition.name
                  : translations[member.kind][0]}
              </strong>
              {definition.personality && (
                <span className="habitat-personality">
                  {locale === 'zh'
                    ? definition.personality
                    : locale === 'en'
                      ? personalities[member.kind]
                      : translations[member.kind][locale === 'ja' ? 1 : 2]}
                </span>
              )}
              <p>
                {member.kind === 'calculator'
                  ? calculatorDescriptions[locale]
                  : locale === 'zh'
                    ? definition.description
                    : t.hint}
              </p>
            </>
          ) : (
            <>
              {!loading && (
                <div className="habitat-profile-doodle" aria-hidden="true">
                  <svg viewBox="0 0 70 70" fill="none">
                    <path
                      d="M21 49q-12-28 5-28 6-13 16-4 19-4 17 16 9 18-10 23-19 9-28-7Z"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeDasharray="3 4"
                    />
                    <circle cx="31" cy="35" r="2" fill="currentColor" />
                    <circle cx="47" cy="35" r="2" fill="currentColor" />
                    <path
                      d="M34 44q5 5 10 0"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>
              )}
              {loading ? (
                <LoadingState kind="pocket" compact label={t.loading} />
              ) : (
                <span>{currentDay ? t.empty : t.past}</span>
              )}
            </>
          )}
        </aside>
        {count > 0 && (
          <div
            className="habitat-roster"
            role="group"
            aria-label={t.count}
            onPointerDown={(e) => e.stopPropagation()}
          >
            {(
              world.current?.capture()?.members ??
              record.current?.state.members ??
              []
            ).map((m) => (
              <button
                key={m.id}
                aria-label={companionCatalog[m.kind].name}
                title={companionCatalog[m.kind].name}
                className={`${m.id === picked?.id ? 'is-selected' : ''} ${m.hp === 0 ? 'is-gone' : ''}`}
                onClick={() => {
                  setSelected(m.id);
                  world.current?.nudge(m.id, ' ');
                }}
                disabled={m.hp === 0}
              >
                <CompanionArt
                  kind={m.kind}
                  expression={m.hp === 0 ? 'sleepy' : 'idle'}
                />
              </button>
            ))}
          </div>
        )}
        {error && (
          <button
            className="habitat-error"
            onClick={() => setRetry((v) => v + 1)}
          >
            {error}
          </button>
        )}
        {!currentDay && <span className="habitat-day-status">{t.past}</span>}
        {currentDay && !accountId && (
          <span className="habitat-day-status">{t.login}</span>
        )}
        {saved && accountId && (
          <span className="sr-only" role="status">
            {t.saved}
          </span>
        )}
      </div>
    </FeatureGate>
  );
}
