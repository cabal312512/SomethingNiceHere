import type { OptionalExperience } from './optional-experience';
import { StoryEntryMark } from '../components/StoryEntryMark';

export const storyPlaceholder: OptionalExperience = {
  id: 'story',
  comingSoon: true,
  label: (locale) =>
    ({
      zh: '剧情模式',
      en: 'Story mode',
      ja: 'ストーリーモード',
      ko: '스토리 모드',
    })[locale],
  Mark: StoryEntryMark,
  View: () => null,
  worldClass: '',
};
