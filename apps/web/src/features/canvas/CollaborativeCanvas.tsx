import { LoadingMark, LoadingState } from '../../components/LoadingState';
import { useRef, useState, type CSSProperties } from 'react';
import type { Locale } from '@snh/contracts';
import {
  canvasColors,
  canvasBodyBounds,
  canvasWidth,
  canvasHeight,
  canvasNoteStyles,
  canvasStamps,
  type CanvasBody,
  type PublicCanvasObject,
} from '@snh/contracts/canvas';
import { Icon } from '../../components/Icon';
import { CanvasStage } from './CanvasStage';
import { FeatureGate } from '../../components/FeatureGate';
import { CanvasToolIcon } from './CanvasToolIcon';
import { CanvasArtPreview } from './CanvasArtPreview';
import { CanvasEmblem } from './CanvasEmblem';
import { useCanvasRoom } from './use-canvas-room';
import './canvas.css';
import './canvas-phone.css';
const basic = [
  'ink',
  'pencil',
  'marker',
  'line',
  'arrow',
  'rectangle',
  'ellipse',
] as const;
const creative = [
  'ribbon',
  'bubbles',
  'garden',
  'constellation',
  'stitch',
  'mosaic',
  'cloud',
  'ripple',
  'firefly',
] as const;
const labels: Record<string, string[]> = {
  // Short descriptive names are also used by the tooltips and accessible labels.
  ink: ['钢笔', 'Pen', 'ペン', '펜'],
  pencil: ['铅笔', 'Pencil', '鉛筆', '연필'],
  marker: ['荧光笔', 'Highlighter', 'マーカー', '형광펜'],
  line: ['直线', 'Line', '直線', '직선'],
  arrow: ['箭头', 'Arrow', '矢印', '화살표'],
  rectangle: ['矩形', 'Rectangle', '四角', '사각형'],
  ellipse: ['椭圆', 'Ellipse', '楕円', '타원'],
  ribbon: ['丝带', 'Ribbon', 'リボン', '리본'],
  bubbles: ['泡泡', 'Bubbles', '泡', '비눗방울'],
  garden: ['花草', 'Garden', '花', '꽃밭'],
  constellation: ['星座连线', 'Constellation', '星座', '별자리'],
  stitch: ['针脚', 'Stitches', '縫い目', '바느질'],
  mosaic: ['拼贴颗粒', 'Mosaic', 'モザイク', '모자이크'],
  cloud: ['棉花云', 'Cotton clouds', '綿雲', '구름'],
  ripple: ['水波纹', 'Ripples', '波紋', '물결'],
  firefly: ['萤光', 'Fireflies', '蛍', '반딧불'],
  select: ['选择 / 移动', 'Select / move', '選択・移動', '선택 / 이동'],
  hand: ['拖动画面', 'Pan', '画面移動', '화면 이동'],
  erase: ['擦自己的', 'Erase my work', '自分の絵を消す', '내 그림 지우기'],
  undo: ['撤回一笔', 'Undo my last mark', 'ひとつ戻す', '내 작업 되돌리기'],
  tape: ['胶带便签', 'Taped', 'テープ', '테이프'],
  fold: ['折角纸', 'Folded', '折り紙', '접힌 종이'],
  ticket: ['小票', 'Ticket', 'チケット', '티켓'],
  leaf: ['叶片', 'Leaf', '葉', '나뭇잎'],
  cloudNote: ['云朵纸', 'Cloud note', '雲の付箋', '구름 메모'],
  postcard: ['明信片', 'Postcard', 'はがき', '엽서'],
  torn: ['撕边纸', 'Torn paper', 'ちぎり紙', '찢은 종이'],
  tab: ['索引卡', 'Tab', 'カード', '색인 카드'],
  planet: ['小行星', 'Planet', '惑星', '행성'],
  kite: ['风筝', 'Kite', '凧', '연'],
  sprout: ['小芽', 'Sprout', '芽', '새싹'],
  shell: ['贝壳', 'Shell', '貝', '조개'],
  star: ['星星', 'Star', '星', '별'],
  plane: ['纸飞机', 'Paper plane', '紙飛行機', '종이비행기'],
  balloon: ['气球', 'Balloon', '風船', '풍선'],
  pinwheel: ['风车', 'Pinwheel', '風車', '바람개비'],
  mushroom: ['蘑菇', 'Mushroom', 'きのこ', '버섯'],
  house: ['小屋', 'House', '小さな家', '작은 집'],
  tree: ['果树', 'Fruit tree', '果樹', '과일나무'],
  butterfly: ['蝴蝶', 'Butterfly', '蝶', '나비'],
  rotateLeft: ['向左旋转', 'Rotate left', '左に回す', '왼쪽 회전'],
  rotateRight: ['向右旋转', 'Rotate right', '右に回す', '오른쪽 회전'],
  straighten: ['摆正便签', 'Straighten note', '角度を戻す', '각도 초기화'],
};
const stampColors: Record<(typeof canvasStamps)[number], CanvasBody['color']> =
  {
    planet: '#397fc5',
    kite: '#e9808a',
    sprout: '#58b597',
    shell: '#d88fbd',
    star: '#e7bb54',
    plane: '#36a7b5',
    balloon: '#e9808a',
    pinwheel: '#eea16c',
    mushroom: '#e9808a',
    house: '#36a7b5',
    tree: '#92b863',
    butterfly: '#a297d6',
  };
const paletteNames = {
  zh: [
    '湖蓝',
    '青蓝',
    '薄荷绿',
    '草叶绿',
    '杏黄',
    '蜜橙',
    '珊瑚粉',
    '莓果粉',
    '浅紫',
    '雾蓝',
    '墨蓝',
    '奶油白',
  ],
  en: [
    'Lake blue',
    'Turquoise',
    'Mint',
    'Leaf green',
    'Apricot',
    'Tangerine',
    'Coral',
    'Berry',
    'Lilac',
    'Periwinkle',
    'Ink blue',
    'Cream',
  ],
  ja: [
    '湖の青',
    'ターコイズ',
    'ミント',
    '若葉',
    '杏色',
    '蜜柑',
    '珊瑚色',
    'ベリー',
    '薄紫',
    '霧の青',
    '墨青',
    'クリーム',
  ],
  ko: [
    '호수 파랑',
    '청록',
    '민트',
    '풀잎',
    '살구',
    '귤색',
    '산호',
    '베리',
    '연보라',
    '안개 파랑',
    '먹색',
    '크림',
  ],
};
const words = {
  zh: {
    title: '一起画',
    back: '返回',
    basic: '基础',
    creative: '花样',
    notes: '便签',
    stamps: '摆件',
    online: '已连接',
    connecting: '连接中',
    offline: '正在重连',
    people: '在线',
    place: '放置便签',
    stamp: '放置摆件',
    update: '保存修改',
    text: '写在便签上',
    erase: '橡皮只擦自己的作品',
    helpLabel: '操作提示',
    moveHelp: '用箭头工具拖动自己的便签和摆件，松手保存位置。',
    closed: '一起画暂时关闭',
    frozen: '画布已冻结，可以继续看',
    help: '滚轮缩放 · 空格拖动 · 手机双指移动和缩放',
    limits: '每件作品范围有限，每天最多新增 600 件。',
    mine: '你的便签',
    theirs: '其他人的便签',
    pending: '正在保存',
    newNote: '另写一张',
    emptyNote: '先写点内容',
    done: '已同步',
  },
  en: {
    title: 'Draw together',
    back: 'Back',
    basic: 'Basic',
    creative: 'Playful',
    notes: 'Notes',
    stamps: 'Objects',
    online: 'Connected',
    connecting: 'Connecting',
    offline: 'Reconnecting',
    people: 'online',
    place: 'Place note',
    stamp: 'Place object',
    update: 'Save changes',
    text: 'Write a note',
    erase: 'Only your own work can be erased',
    helpLabel: 'Tips',
    moveHelp:
      'Use the arrow tool to drag your notes and objects. Release to save.',
    closed: 'The canvas is closed',
    frozen: 'Frozen · viewing is still available',
    help: 'Wheel to zoom · Space to pan · Two fingers on mobile',
    limits: 'Marks have size limits. Up to 600 additions per day.',
    mine: 'Your note',
    theirs: 'Someone else’s note',
    pending: 'Saving',
    newNote: 'New note',
    emptyNote: 'Write something first',
    done: 'Synced',
  },
  ja: {
    title: '一緒に描く',
    back: '戻る',
    basic: '基本',
    creative: 'あそび',
    notes: '付箋',
    stamps: '小物',
    online: '接続済み',
    connecting: '接続中',
    offline: '再接続中',
    people: '人',
    place: '付箋を置く',
    stamp: '小物を置く',
    update: '変更を保存',
    text: '付箋に書く',
    erase: '消せるのは自分の作品だけ',
    helpLabel: '使い方',
    moveHelp: '矢印ツールで自分の付箋や小物をドラッグし、離すと保存されます。',
    closed: '画布は現在閉じています',
    frozen: '凍結中・閲覧できます',
    help: 'ホイールで拡大・スペースで移動・スマホは二本指',
    limits: '作品の大きさと回数には制限があります。',
    mine: '自分の付箋',
    theirs: 'ほかの人の付箋',
    pending: '保存中',
    newNote: '新しい付箋',
    emptyNote: '先に文字を書いてください',
    done: '同期済み',
  },
  ko: {
    title: '함께 그리기',
    back: '뒤로',
    basic: '기본',
    creative: '꾸미기',
    notes: '메모',
    stamps: '소품',
    online: '연결됨',
    connecting: '연결 중',
    offline: '재연결 중',
    people: '명',
    place: '메모 놓기',
    stamp: '소품 놓기',
    update: '수정 저장',
    text: '메모 쓰기',
    erase: '내 작품만 지울 수 있어요',
    helpLabel: '사용 안내',
    moveHelp: '화살표 도구로 내 메모와 소품을 끌고 놓으면 위치가 저장돼요.',
    closed: '그림판이 닫혀 있어요',
    frozen: '동결됨 · 볼 수는 있어요',
    help: '휠로 확대 · 스페이스로 이동 · 모바일은 두 손가락',
    limits: '작품 크기와 횟수에 제한이 있어요.',
    mine: '내 메모',
    theirs: '다른 사람의 메모',
    pending: '저장 중',
    newNote: '새 메모',
    emptyNote: '먼저 내용을 적어 주세요',
    done: '동기화됨',
  },
};
const errorWords: Record<string, string> = {
  CANVAS_TEXT_REJECTED: '便签没有通过自动检查，请调整文字后再放置。',
  CANVAS_NOT_YOURS: '只能擦除或修改自己的作品。',
  CANVAS_FROZEN: '画布已暂停修改，可以继续浏览。',
  CANVAS_FULL: '画布或你的作品数量达到上限，可以先整理自己的内容。',
  RATE_LIMITED: '先停一小会儿，再继续画。',
  CANVAS_CHANGED: '画布刚刚被恢复或整理，已重新同步，请再试一次。',
  VERSION_CONFLICT: '这件作品已变化，正在同步最新版本。',
  CANVAS_OFFLINE: '连接还没恢复，暂时不能提交。',
  CANVAS_TIMEOUT: '暂时没有收到确认，请等待重连后检查画布。',
};
export default function CollaborativeCanvas({
  locale,
  onClose,
}: {
  locale: Locale;
  onClose: () => void;
}) {
  const t = words[locale],
    li = ['zh', 'en', 'ja', 'ko'].indexOf(locale),
    label = (key: string) => labels[key]?.[li] ?? key;
  const room = useCanvasRoom(),
    [group, setGroup] = useState<'basic' | 'creative' | 'notes' | 'stamps'>(
      'basic',
    ),
    [tool, setTool] = useState('paint'),
    [brush, setBrush] =
      useState<Extract<CanvasBody, { kind: 'stroke' }>['brush']>('ink'),
    [color, setColor] = useState<CanvasBody['color']>(canvasColors[0]),
    [size, setSize] = useState(7),
    [noteStyle, setNoteStyle] =
      useState<(typeof canvasNoteStyles)[number]>('tape'),
    [noteText, setNoteText] = useState(''),
    [noteRotation, setNoteRotation] = useState(0),
    [notePending, setNotePending] = useState(false),
    [stamp, setStamp] = useState<(typeof canvasStamps)[number]>('planet'),
    [selected, setSelected] = useState<PublicCanvasObject | null>(null),
    [notice, setNotice] = useState(''),
    [saving, setSaving] = useState(0),
    [help, setHelp] = useState(false);
  const history = useRef<string[]>([]),
    noteInFlight = useRef(false),
    proportions: Record<(typeof canvasNoteStyles)[number], [number, number]> = {
      tape: [224, 178],
      fold: [208, 202],
      ticket: [270, 142],
      leaf: [252, 182],
      cloud: [252, 188],
      postcard: [264, 180],
      torn: [218, 206],
      tab: [244, 174],
    },
    note: CanvasBody = {
      kind: 'note',
      style: noteStyle,
      color,
      text: noteText.trim(),
      width: noteText.length > 100 ? 270 : proportions[noteStyle][0],
      height: noteText.length > 100 ? 240 : proportions[noteStyle][1],
      rotation: noteRotation,
    };
  const writable =
    room.status === 'online' &&
    !!room.board?.settings.enabled &&
    !room.board.settings.frozen;
  const explain = (error: unknown) => {
    const code = error instanceof Error ? error.message : String(error);
    if (code === 'CANVAS_LEFT') return;
    setNotice(
      locale === 'zh'
        ? (errorWords[code] ?? '暂时未能保存，请稍后再试。')
        : code === 'CANVAS_TEXT_REJECTED'
          ? [
              'The note did not pass the automatic check.',
              '付箋の確認に通りませんでした。',
              '메모 검사를 통과하지 못했어요.',
            ][li - 1]!
          : 'Please try again.',
    );
  };
  async function add(object: PublicCanvasObject) {
    const isNote = object.body.kind === 'note';
    if (isNote && noteInFlight.current) return;
    if (isNote) {
      noteInFlight.current = true;
      setNotePending(true);
      setTool('select');
    }
    setSaving((n) => n + 1);
    setNotice('');
    try {
      const o = await room.submit({
        action: 'add',
        id: object.id,
        x: object.x,
        y: object.y,
        body: object.body,
      });
      history.current.push(o.id);
      if (isNote) {
        setNoteText('');
        setSelected(null);
      }
    } catch (e) {
      explain(e);
    } finally {
      setSaving((n) => Math.max(0, n - 1));
      if (isNote) {
        noteInFlight.current = false;
        setNotePending(false);
      }
    }
  }
  async function remove(object: PublicCanvasObject) {
    try {
      await room.submit({
        action: 'remove',
        id: object.id,
        version: object.version,
      });
      if (selected?.id === object.id) setSelected(null);
    } catch (e) {
      explain(e);
    }
  }
  async function edit(object: PublicCanvasObject) {
    const b = canvasBodyBounds(object.body);
    object = {
      ...object,
      x: Math.round(
        Math.max(
          Math.max(24, -b.x),
          Math.min(canvasWidth - b.x - b.width, object.x),
        ),
      ),
      y: Math.round(
        Math.max(
          Math.max(24, -b.y),
          Math.min(canvasHeight - b.y - b.height, object.y),
        ),
      ),
    };
    try {
      const saved = await room.submit({
        action: 'edit',
        id: object.id,
        version: object.version,
        x: object.x,
        y: object.y,
        body: object.body,
      });
      setSelected((current) => (current?.id === saved.id ? saved : current));
    } catch (e) {
      explain(e);
    }
  }
  function pick(object: PublicCanvasObject | null) {
    setSelected(object);
    if (object?.body.kind === 'note') {
      setGroup('notes');
      setNoteText(object.body.text);
      setNoteStyle(object.body.style);
      setColor(object.body.color);
      setNoteRotation(object.body.rotation);
    } else if (object?.body.kind === 'stamp') {
      setGroup('stamps');
      setStamp(object.body.stamp);
      setColor(object.body.color);
    }
  }
  const chooseGroup = (g: typeof group) => {
    setGroup(g);
    setSelected(null);
    setTool(g === 'stamps' ? 'place' : g === 'notes' ? 'select' : 'paint');
  };
  return (
    <section
      className={`garden shared-canvas-stage group-${group}`}
      aria-label={t.title}
    >
      <header className="shared-canvas-heading">
        <span className="shared-canvas-logo">
          <CanvasEmblem />
        </span>
        <h1>{t.title}</h1>
        <span className={`canvas-connection is-${room.status}`} role="status">
          {room.status === 'online' ? <i /> : <LoadingMark kind="canvas" />}
          {
            t[
              room.status === 'online'
                ? 'online'
                : room.status === 'offline'
                  ? 'offline'
                  : 'connecting'
            ]
          }
        </span>
        <span className="sr-only" role="status">
          {saving ? t.pending : t.done}
        </span>
        <span className="canvas-people">
          {room.people} {t.people}
        </span>
        <button className="canvas-back" onClick={onClose}>
          <Icon name="arrow" size={15} />
          {t.back}
        </button>
      </header>
      <div className="shared-canvas-layout">
        <aside className="canvas-toolbox">
          <div className="canvas-tool-tabs" role="tablist" aria-label={t.title}>
            {(['basic', 'creative', 'notes', 'stamps'] as const).map((g) => (
              <button
                key={g}
                role="tab"
                aria-selected={group === g}
                disabled={notePending}
                onClick={() => chooseGroup(g)}
              >
                <CanvasToolIcon
                  name={
                    g === 'basic'
                      ? 'ink'
                      : g === 'creative'
                        ? 'ribbon'
                        : g === 'notes'
                          ? 'note'
                          : 'planet'
                  }
                />
                <span>{t[g]}</span>
              </button>
            ))}
          </div>
          <div className="canvas-tools-content">
            {(group === 'basic' || group === 'creative') && (
              <div className="canvas-brush-grid">
                {(group === 'basic' ? basic : creative).map((name) => (
                  <button
                    key={name}
                    className={
                      brush === name && tool === 'paint' ? 'is-selected' : ''
                    }
                    title={label(name)}
                    aria-label={label(name)}
                    aria-pressed={brush === name && tool === 'paint'}
                    onClick={() => {
                      setBrush(name);
                      setTool('paint');
                    }}
                  >
                    {group === 'creative' ? (
                      <CanvasArtPreview
                        body={{
                          kind: 'stroke',
                          brush: name,
                          color,
                          size: 14,
                          points: [
                            [0, 28],
                            [20, 9],
                            [40, 27],
                            [60, 30],
                            [83, 12],
                          ],
                        }}
                      />
                    ) : (
                      <CanvasToolIcon name={name} />
                    )}
                    <span>{label(name)}</span>
                  </button>
                ))}
              </div>
            )}
            {group === 'notes' && (
              <div className="canvas-note-maker">
                <div className="canvas-note-styles">
                  {canvasNoteStyles.map((style) => (
                    <button
                      key={style}
                      aria-label={label(
                        style === 'cloud' ? 'cloudNote' : style,
                      )}
                      title={label(style === 'cloud' ? 'cloudNote' : style)}
                      className={`note-swatch note-${style} ${noteStyle === style ? 'is-selected' : ''}`}
                      aria-pressed={noteStyle === style}
                      disabled={notePending || (!!selected && !selected.mine)}
                      onClick={() => setNoteStyle(style)}
                      style={{ '--note-color': color } as CSSProperties}
                    >
                      <CanvasArtPreview
                        body={{
                          kind: 'note',
                          style,
                          color,
                          text: '',
                          width: proportions[style][0],
                          height: proportions[style][1],
                          rotation: 0,
                        }}
                      />
                    </button>
                  ))}
                </div>
                <label className={`canvas-note-editor note-${noteStyle}`}>
                  <CanvasArtPreview
                    paper
                    body={{
                      ...note,
                      kind: 'note',
                      text: '',
                      width: 224,
                      height: 220,
                      rotation: 0,
                    }}
                  />
                  <span className="sr-only">{t.text}</span>
                  <textarea
                    aria-label={t.text}
                    placeholder={t.text}
                    maxLength={280}
                    value={noteText}
                    readOnly={!!selected && !selected.mine}
                    disabled={notePending}
                    onChange={(e) => setNoteText(e.target.value)}
                  />
                  <small>{noteText.length}/280</small>
                </label>
                <div
                  className="canvas-note-rotation"
                  role="group"
                  aria-label={label('rotateRight')}
                >
                  <button
                    title={label('rotateLeft')}
                    aria-label={label('rotateLeft')}
                    disabled={notePending || (!!selected && !selected.mine)}
                    onClick={() =>
                      setNoteRotation((n) => (n - 15 < -180 ? 180 : n - 15))
                    }
                  >
                    <CanvasToolIcon name="rotateLeft" />
                  </button>
                  <button
                    className="canvas-note-angle"
                    aria-label={label('straighten')}
                    title={label('straighten')}
                    disabled={notePending || (!!selected && !selected.mine)}
                    onClick={() => setNoteRotation(0)}
                  >
                    <i style={{ rotate: `${noteRotation}deg` }} />
                    {noteRotation}°
                  </button>
                  <button
                    title={label('rotateRight')}
                    aria-label={label('rotateRight')}
                    disabled={notePending || (!!selected && !selected.mine)}
                    onClick={() =>
                      setNoteRotation((n) => (n + 15 > 180 ? -180 : n + 15))
                    }
                  >
                    <CanvasToolIcon name="rotateRight" />
                  </button>
                </div>
                {(!selected || selected.mine) && (
                  <button
                    className={`canvas-place-button ${tool === 'place' ? 'is-ready' : ''}`}
                    disabled={!writable || !noteText.trim() || notePending}
                    onClick={() => {
                      if (selected) void edit({ ...selected, body: note });
                      else setTool('place');
                    }}
                  >
                    {notePending ? (
                      <LoadingState inline kind="canvas" label={t.pending} />
                    ) : selected ? (
                      t.update
                    ) : (
                      t.place
                    )}
                    <Icon name="plus" size={13} />
                  </button>
                )}
                {selected && (
                  <button
                    className="canvas-note-new"
                    onClick={() => {
                      setSelected(null);
                      setNoteText('');
                      setTool('select');
                    }}
                  >
                    {t.newNote}
                  </button>
                )}
              </div>
            )}
            {group === 'stamps' && (
              <div className="canvas-stamp-grid">
                {canvasStamps.map((name) => (
                  <button
                    key={name}
                    aria-label={label(name)}
                    title={label(name)}
                    className={stamp === name ? 'is-selected' : ''}
                    onClick={() => {
                      setStamp(name);
                      setSelected(null);
                      setColor(stampColors[name]);
                      setTool('place');
                    }}
                  >
                    <CanvasArtPreview
                      body={{
                        kind: 'stamp',
                        stamp: name,
                        color: stamp === name ? color : stampColors[name],
                        size: 96,
                        rotation: 0,
                      }}
                    />
                    <span>{label(name)}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="canvas-palette" role="group" aria-label="颜色">
            {canvasColors.map((c, index) => (
              <button
                key={c}
                aria-label={`颜色 ${c}`}
                title={paletteNames[locale][index]}
                aria-pressed={color === c}
                className={color === c ? 'is-selected' : ''}
                style={{ '--paint': c } as CSSProperties}
                onClick={() => setColor(c)}
              />
            ))}
          </div>
          {(group === 'basic' || group === 'creative') && (
            <div className="canvas-brush-sizes" role="group" aria-label="粗细">
              {[3, 7, 13, 18].map((s) => (
                <button
                  key={s}
                  aria-label={`粗细 ${s}`}
                  aria-pressed={size === s}
                  className={size === s ? 'is-selected' : ''}
                  onClick={() => setSize(s)}
                >
                  <i
                    style={{ width: Math.min(13, s), height: Math.min(13, s) }}
                  />
                </button>
              ))}
            </div>
          )}
          <div className="canvas-utility-tools">
            {['select', 'hand', 'erase', 'undo'].map((name) => (
              <button
                key={name}
                aria-label={label(name)}
                title={label(name)}
                className={tool === name ? 'is-selected' : ''}
                aria-pressed={name === 'undo' ? undefined : tool === name}
                disabled={
                  name === 'undo'
                    ? !writable || !history.current.length
                    : name === 'erase'
                      ? !writable
                      : false
                }
                onClick={() => {
                  if (name === 'undo') {
                    const id = history.current.pop(),
                      o = room.objects.find((o) => o.id === id);
                    if (o) void remove(o);
                  } else setTool(name);
                }}
              >
                <CanvasToolIcon name={name} />
              </button>
            ))}
          </div>
          <button
            className="canvas-help-toggle"
            aria-expanded={help}
            aria-label={t.helpLabel}
            title={t.helpLabel}
            onClick={() => setHelp((v) => !v)}
          >
            <CanvasToolIcon name="help" />
            <span>{t.helpLabel}</span>
          </button>
          {help && (
            <div className="canvas-help">
              <p>{t.moveHelp}</p>
              <p>{t.erase}</p>
              <p>{t.help}</p>
              <p>{t.limits}</p>
              <p>
                {room.board?.settings.operationsPerMinute ?? 45} / min ·{' '}
                {room.board?.settings.maxPerPerson ?? 240} max
              </p>
            </div>
          )}
        </aside>
        <FeatureGate
          className="canvas-main-card"
          locale={locale}
          disabled={room.board?.settings.enabled === false}
        >
          <CanvasStage
            objects={room.objects}
            drafts={room.drafts}
            tool={tool}
            brush={brush}
            color={color}
            size={size}
            placement={
              group === 'notes'
                ? note
                : group === 'stamps'
                  ? { kind: 'stamp', stamp, color, size: 96, rotation: -7 }
                  : undefined
            }
            writable={writable}
            onAdd={(o) => void add(o)}
            onRemove={(o) => void remove(o)}
            onEdit={edit}
            onSelect={pick}
            onPreview={room.preview}
            onNotice={explain}
          />
          {room.board?.settings.frozen && (
            <div className="canvas-freeze-badge">{t.frozen}</div>
          )}
          {notice && (
            <button
              className="canvas-notice"
              role="alert"
              onClick={() => setNotice('')}
            >
              {notice}
            </button>
          )}
        </FeatureGate>
      </div>
    </section>
  );
}
