/** Authored entrances still come from offscreen. Their on-screen stage leaves
 * the phone header and gesture area free, without changing desktop choreography. */
export function eventStage(width: number, height: number) {
  const phone = width < 700 || (width < 1000 && height < 500);
  const top = phone ? Math.min(104, height * 0.2) : 0;
  const bottom = height - (phone ? 24 : 0);
  return { top, bottom, height: bottom - top };
}
