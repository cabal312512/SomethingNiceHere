import type { OptionalExperience } from '../lib/optional-experience';
import type { Locale } from '@snh/contracts';
import { useBackgroundMusic } from '../features/settings/BackgroundMusic';

/** Host capabilities are injected; optional scenes never need to import the website's music state. */
export function OptionalExperienceView({
  experience,
  ...props
}: {
  experience: OptionalExperience;
  locale: Locale;
  suspended: boolean;
  onClose: () => void;
}) {
  const { hold } = useBackgroundMusic();
  const View = experience.View;
  return <View {...props} holdMusic={hold} />;
}
