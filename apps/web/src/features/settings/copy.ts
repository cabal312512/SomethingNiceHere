import type { Locale } from '@snh/contracts';
const zh = {
  settings: '设置',
  blockCompanions: '阻止伙伴进入页面',
  peaceful: '和平共处',
  peacefulHelp: '减少打斗场景',
  close: '收起设置',
  back: '返回设置',
  contact: '联系作者',
  credits: '代码与依赖',
  musicCredits: '音乐署名',
  copyright: '版权声明',
  music: '背景音乐',
  volume: '音乐音量',
  language: '语言',
  scheduled: '稍后播放',
  waiting: '点击页面后继续播放',
  error: '音乐暂时无法播放',
  playing: '正在播放',
  off: '已关闭',
  author: '作者',
  email: '发送邮件',
  dismiss: '关闭',
  references: '本站使用的主要开源项目。各项目保留自己的版权与许可证。',
  notices: '查看完整许可文本',
  lexicon: '内容检查词库',
  source: '原始小游戏代码',
  sourceNote:
    '小游戏部分实现改编自 cabal312512 创作的 puchi-workshop，原项目采用 MIT 许可证。',
  noMusic: '暂未配置背景音乐。添加音源后，这里会显示曲名、作者、来源与许可证。',
  musicNote: '音乐及录音的权利归各自权利人所有，使用范围依所附许可证。',
  rights:
    '本站由 cabal312512 创作的原创代码、设计与内容保留所有权利。未经授权，请勿复制、修改或分发。',
  excluded:
    '上述声明不包含第三方代码、依赖、素材及音乐，也不改变 puchi-workshop 等另行发布作品的原有许可证。用户发布的内容仍归其相应权利人所有。',
  avatar: '作者使用的头像的相关权利归原权利人所有',
};
type Copy = typeof zh;
export const settingsCopy: Record<Locale, Copy> = {
  zh,
  en: {
    settings: 'Settings',
    blockCompanions: 'Keep companions out of pages',
    peaceful: 'Peaceful coexistence',
    peacefulHelp: 'Fewer battle scenes',
    close: 'Collapse settings',
    back: 'Back to settings',
    contact: 'Contact',
    credits: 'Code & dependencies',
    musicCredits: 'Music credits',
    copyright: 'Copyright',
    music: 'Background music',
    volume: 'Music volume',
    language: 'Language',
    scheduled: 'Starting soon',
    waiting: 'Interact with the page to resume',
    error: 'Music is unavailable',
    playing: 'Playing',
    off: 'Off',
    author: 'Creator',
    email: 'Send email',
    dismiss: 'Close',
    references:
      'The main open-source projects used by this site retain their own copyrights and licenses.',
    notices: 'Full license notices',
    lexicon: 'Content-checking lexicon',
    source: 'Original game code',
    sourceNote:
      'Parts of the game are adapted from puchi-workshop, created by cabal312512 and released under the MIT License.',
    noMusic:
      'No background music is configured. Track, artist, source and license will appear here when music is added.',
    musicNote:
      'Music and recording rights belong to their respective owners and are used under the accompanying license.',
    rights:
      'Original code, design and content created by cabal312512 for this site are reserved. Copying, modification or distribution requires permission.',
    excluded:
      'This does not include third-party code, dependencies, assets or music, nor does it change the original licenses of separately released works such as puchi-workshop. User contributions remain with their respective rights holders.',
    avatar:
      'Rights to the avatar used by the creator belong to its original rights holder.',
  },
  ja: {
    settings: '設定',
    blockCompanions: 'ページへの仲間の登場を止める',
    peaceful: '平和に過ごす',
    peacefulHelp: '戦闘シーンを減らす',
    close: '設定を閉じる',
    back: '設定に戻る',
    contact: '作者に連絡',
    credits: 'コード・依存関係',
    musicCredits: '音楽クレジット',
    copyright: '著作権',
    music: 'BGM',
    volume: '音量',
    language: '言語',
    scheduled: 'まもなく再生',
    waiting: '画面を操作すると再開します',
    error: '音楽を再生できません',
    playing: '再生中',
    off: 'オフ',
    author: '作者',
    email: 'メールを送る',
    dismiss: '閉じる',
    references:
      '主に使用しているオープンソースです。各プロジェクトの著作権とライセンスを保持します。',
    notices: 'ライセンス全文',
    lexicon: 'コンテンツ確認用辞書',
    source: '元のゲームコード',
    sourceNote:
      'ゲームの一部は cabal312512 が制作した puchi-workshop を改変しており、元のプロジェクトは MIT ライセンスで公開されています。',
    noMusic:
      'BGM は未設定です。追加後、曲名・作者・出典・ライセンスを表示します。',
    musicNote:
      '音楽と録音の権利は各権利者に帰属し、添付ライセンスに従って使用します。',
    rights:
      'cabal312512 が制作した当サイト独自のコード・デザイン・コンテンツの権利を留保します。許可なく複製・改変・配布することはできません。',
    excluded:
      '第三者のコード・依存関係・素材・音楽は対象外です。puchi-workshop など別途公開した作品の元のライセンスも変更しません。ユーザーの投稿の権利は各権利者に帰属します。',
    avatar: '作者が使用するアバターの権利は元の権利者に帰属します。',
  },
  ko: {
    settings: '설정',
    blockCompanions: '페이지에 친구가 나타나지 않기',
    peaceful: '평화롭게 지내기',
    peacefulHelp: '전투 장면 줄이기',
    close: '설정 접기',
    back: '설정으로',
    contact: '제작자 연락처',
    credits: '코드와 의존성',
    musicCredits: '음악 크레딧',
    copyright: '저작권',
    music: '배경 음악',
    volume: '음량',
    language: '언어',
    scheduled: '잠시 후 재생',
    waiting: '화면을 조작하면 재생됩니다',
    error: '음악을 재생할 수 없습니다',
    playing: '재생 중',
    off: '꺼짐',
    author: '제작자',
    email: '메일 보내기',
    dismiss: '닫기',
    references:
      '사이트에서 사용하는 주요 오픈 소스입니다. 각 프로젝트의 저작권과 라이선스는 유지됩니다.',
    notices: '전체 라이선스',
    lexicon: '콘텐츠 확인 사전',
    source: '원본 게임 코드',
    sourceNote:
      '게임 일부는 cabal312512이 제작하고 MIT 라이선스로 공개한 puchi-workshop을 수정했습니다.',
    noMusic:
      '배경 음악이 아직 설정되지 않았습니다. 추가하면 곡명, 제작자, 출처, 라이선스가 표시됩니다.',
    musicNote:
      '음악과 녹음의 권리는 각 권리자에게 있으며 첨부된 라이선스에 따라 사용합니다.',
    rights:
      'cabal312512이 제작한 사이트의 독자 코드, 디자인, 콘텐츠에 대한 모든 권리를 보유합니다. 복제, 수정, 배포에는 허락이 필요합니다.',
    excluded:
      '제삼자의 코드, 의존성, 소재, 음악은 이 선언에서 제외됩니다. puchi-workshop 등 별도로 공개한 작품의 원래 라이선스도 변경하지 않습니다. 사용자 게시물의 권리는 각 권리자에게 있습니다.',
    avatar:
      '제작자가 사용하는 프로필 이미지의 권리는 원래 권리자에게 있습니다.',
  },
};
