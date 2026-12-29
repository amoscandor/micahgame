// Singleton background music for every non-battle scene.
// The Battle scene calls stopMenuMusic() so it doesn't fight the battle music.

let audio: HTMLAudioElement | null = null;
let gestureBound = false;
let held = false; // true while Oper (the guide) is on screen: music waits until he's done

export function startMenuMusic(): void {
  if (held) { ensureAudio(); return; }
  if (audio) {
    audio.play().catch(() => { /* needs gesture */ });
    return;
  }
  ensureAudio();
  audio!.play().catch(() => { /* needs gesture */ });
  if (!gestureBound) {
    gestureBound = true;
    const tryPlay = () => audio && !held && audio.play().catch(() => { /* ignore */ });
    const onGesture = () => {
      tryPlay();
      window.removeEventListener('click', onGesture);
      window.removeEventListener('touchstart', onGesture);
      window.removeEventListener('keydown', onGesture);
    };
    window.addEventListener('click', onGesture);
    window.addEventListener('touchstart', onGesture);
    window.addEventListener('keydown', onGesture);
  }
}

function ensureAudio(): void {
  if (audio) return;
  const base = (import.meta.env?.BASE_URL ?? '/') + 'sounds/';
  audio = new Audio(base + 'menuTheme.mp3');
  audio.loop = true;
  audio.volume = 0.5;
}

export function stopMenuMusic(): void {
  if (audio) audio.pause();
}

// Pause the music while Oper talks, and pick it back up (where it left off) when he leaves.
// resume=false lets go without restarting it (e.g. the player is heading into a fight).
export function holdMenuMusic(on: boolean, resume = true): void {
  const wasHeld = held;
  held = on;
  if (on) { audio?.pause(); return; }
  if (wasHeld && resume && audio) audio.play().catch(() => { /* needs gesture */ });
}
