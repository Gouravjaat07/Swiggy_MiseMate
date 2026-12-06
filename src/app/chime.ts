// Short generated order-confirmation chime (two soft sine tones, ~0.5s).
// No audio asset, no brand tune. Respects a stored mute preference and never
// throws when WebAudio is unavailable or autoplay is blocked.

const MUTE_KEY = 'misemate.sound.muted';

export function isMuted(): boolean {
  try {
    return window.localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setMuted(muted: boolean): void {
  try {
    window.localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
  } catch {
    /* ignore */
  }
}

export type ChimeResult = 'played' | 'muted' | 'blocked' | 'unsupported';

export async function playConfirmationChime(): Promise<ChimeResult> {
  if (isMuted()) return 'muted';
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return 'unsupported';
    const ctx = new Ctx();
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        await ctx.close().catch(() => {});
        return 'blocked';
      }
    }
    if (ctx.state !== 'running') {
      await ctx.close().catch(() => {});
      return 'blocked';
    }
    const notes = [523.25, 783.99]; // C5 -> G5
    const now = ctx.currentTime;
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = now + i * 0.18;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.22, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.22);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.25);
    });
    window.setTimeout(() => ctx.close().catch(() => {}), 800);
    return 'played';
  } catch {
    return 'blocked';
  }
}
