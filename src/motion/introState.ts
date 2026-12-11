// Status intro satu halaman, dibagi antara Preloader, Hero, dan Navbar. Jenis intro dihitung sekali per muat
// halaman, jadi render ulang atau StrictMode tidak mengubahnya menjadi kunjungan ulang di tengah jalan.
import { motionSupported } from './gsap';
import { INTRO_SEEN_KEY, introKind, type IntroKind } from './intro';
import { currentMotionMode } from './modes';

export type IntroPhase = 'pending' | 'exit' | 'done';

interface IntroState {
  kind: IntroKind;
  phase: IntroPhase;
}

let state: IntroState | null = null;
/** Pendengar mengembalikan animasi reveal-nya, agar intro baru dianggap selesai setelah semuanya berhenti. */
type ExitListener = (kind: IntroKind) => gsap.core.Animation | void;
const exitListeners = new Set<ExitListener>();
const doneListeners = new Set<() => void>();

function readSeen(): boolean {
  try {
    return window.sessionStorage.getItem(INTRO_SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

/** Jenis dan fase intro untuk muat halaman ini. Tanpa dukungan gerak (jsdom, peramban lama) tidak ada intro. */
export function resolveIntro(enabled: boolean): Readonly<IntroState> {
  if (!state) {
    const mode = motionSupported ? currentMotionMode() : 'reduced';
    const kind = introKind({ enabled, seen: readSeen(), mode });
    state = { kind, phase: kind === 'none' ? 'done' : 'pending' };
  }
  return state;
}

/** Panel preloader mulai terbuka: hero dan navbar memulai reveal-nya. Mengembalikan animasi-animasi itu. */
export function startIntroExit(): gsap.core.Animation[] {
  if (!state || state.phase !== 'pending') return [];
  state.phase = 'exit';
  const animations: gsap.core.Animation[] = [];
  for (const listener of exitListeners) {
    const animation = listener(state.kind);
    if (animation) animations.push(animation);
  }
  return animations;
}

/** Intro selesai: kunjungan berikutnya di sesi ini memakai versi singkat. */
export function finishIntro(): void {
  if (state) state.phase = 'done';
  for (const listener of doneListeners) listener();
  try {
    window.sessionStorage.setItem(INTRO_SEEN_KEY, '1');
  } catch {
    // Mode privat tanpa storage: kunjungan ulang memutar intro penuh lagi.
  }
}

export function onIntroExit(listener: ExitListener): () => void {
  exitListeners.add(listener);
  return () => exitListeners.delete(listener);
}

/** Intro selesai sepenuhnya (panel dan reveal berhenti): untuk pekerjaan berat yang tidak boleh menyendat intro. */
export function onIntroDone(listener: () => void): () => void {
  doneListeners.add(listener);
  return () => doneListeners.delete(listener);
}

/** Untuk tes: lupakan status muat halaman sebelumnya. */
export function resetIntroForTests(): void {
  state = null;
  exitListeners.clear();
  doneListeners.clear();
}
