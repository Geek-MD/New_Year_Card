import { countdown, newYearInstant } from './new-year-card.js';

// Real time is the default. Only explicitly selected test scenes offset the clock.
export function createDemoClock(mode, timeZone, now = () => Date.now()) {
  if (mode !== 'transition' && mode !== 'celebration') return now;
  const origin = now();
  const midnight = newYearInstant(countdown(origin, timeZone).year, timeZone);
  const simulated = midnight + (mode === 'celebration' ? 5000 : -10000);
  return () => simulated + now() - origin;
}
