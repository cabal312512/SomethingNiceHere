import type { ComponentType } from 'react';
import type { Locale } from '@snh/contracts';

export type ExperienceViewProps = {
  locale: Locale;
  suspended: boolean;
  onClose: () => void;
  holdMusic: () => () => void;
};
export type OptionalExperience = {
  comingSoon?: boolean;
  id: string;
  label: (locale: Locale) => string;
  Mark: ComponentType;
  View: ComponentType<ExperienceViewProps>;
  worldClass: string;
};


import { storyPlaceholder } from './story-placeholder';
export const optionalExperience = storyPlaceholder;
