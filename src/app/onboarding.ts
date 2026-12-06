export const ONBOARDING_DISMISS_KEY = 'misemate.onboarding.dismissed';
export const ONBOARDING_SKIP_KEY = 'misemate.onboarding.skipped';

export function readSkippedSteps(): string[] {
  try {
    const raw = window.localStorage.getItem(ONBOARDING_SKIP_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function writeSkippedSteps(ids: string[]): void {
  try {
    window.localStorage.setItem(ONBOARDING_SKIP_KEY, JSON.stringify(ids));
  } catch {
    /* ignore */
  }
}

export function isOnboardingDismissed(): boolean {
  try {
    return window.localStorage.getItem(ONBOARDING_DISMISS_KEY) === '1';
  } catch {
    return false;
  }
}

export function dismissOnboarding(): void {
  try {
    window.localStorage.setItem(ONBOARDING_DISMISS_KEY, '1');
  } catch {
    /* ignore */
  }
}
