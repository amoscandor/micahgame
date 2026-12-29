// The game guide, Oper (Glooper's brother): the user's clay character walks in (stop-motion
// frames), then explains the game out loud in the user's own recorded voice (assets/guide/voice),
// with a speech bubble and a talking mouth. If a recording can't load, the browser's built-in
// voice (speechSynthesis) reads the line instead. Shown on character select the first time.

import { holdMenuMusic } from './menuMusic';

const BASE = (import.meta.env?.BASE_URL ?? '/') + 'assets/guide/';
const INTRO_FRAMES = 15;
const INTRO_FPS = 7;
const SEEN_KEY = 'fw-guide-seen';

export interface GuideHandle {
  destroy(resumeMusic?: boolean): void;
}

// Each line, and which recording (line-N.m4a) says it.
function lines(): { text: string; clip: number }[] {
  const touch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  const controls = touch
    ? 'Use the joystick on the left to move, and drag on the right side of the screen to look around. Tap FIRE to shoot and JUMP to jump. Tap JUMP twice fast to do a backflip!'
    : 'Use the arrow keys to move and the mouse to look around. Press W to shoot and Q to jump. Press Q twice fast to do a backflip!';
  return [
    { text: "Hi! I'm Oper, Glooper's brother! Welcome to Fighting Wars! I will show you how to play.", clip: 1 },
    { text: 'First, pick your character. Tap one you like, then press PLAY.', clip: 2 },
    { text: 'Next you will see a map. Tap where you want to land.', clip: 3 },
    { text: controls, clip: touch ? 4 : 5 },
    { text: 'Walk over guns to pick them up. They go in your hotbar at the bottom of the screen. Tap a slot to switch.', clip: 6 },
    { text: 'If you get hurt, find a Cool Guys Pizza box and eat it to get health back!', clip: 7 },
    { text: 'Grab a gold compass. Its red needle points to the nearest bot.', clip: 8 },
    { text: 'All the bots will try to fight you. Beat them all to win! Good luck!', clip: 9 },
  ];
}

let current: GuideHandle | null = null;

/** Show the guide if this player hasn't seen it yet (or always, with force). */
export function showGuide(force = false): GuideHandle | null {
  if (!force && localStorage.getItem(SEEN_KEY)) return null;
  current?.destroy(false); // replacing him: the music stays paused

  const script = lines();
  const synth: SpeechSynthesis | undefined = window.speechSynthesis;
  // The music pauses while Oper is here so you can hear him; it comes back when he's done.
  holdMenuMusic(true);
  let destroyed = false;
  let lineIdx = -1;
  let lineStart = 0;
  let introTimer = 0;
  let talkTimer = 0;
  let mouthOpen = false;

  // Preload every frame so the walk-in doesn't flicker.
  const srcs = Array.from({ length: INTRO_FRAMES }, (_, i) => `${BASE}intro-${String(i).padStart(2, '0')}.webp`);
  const openSrc = BASE + 'talk-open.webp';
  const closedSrc = BASE + 'talk-closed.webp';
  [...srcs, openSrc, closedSrc].forEach(s => { const im = new Image(); im.src = s; });
  // His voice: the user's own recordings, one per line.
  const clips = new Map<number, HTMLAudioElement>();
  for (const l of script) {
    const a = new Audio(`${BASE}voice/line-${l.clip}.m4a`);
    a.preload = 'auto';
    clips.set(l.clip, a);
  }
  let playing: HTMLAudioElement | null = null;
  const stopClip = () => { if (playing) { playing.pause(); playing.currentTime = 0; } playing = null; };

  const root = document.createElement('div');
  root.id = 'fw-guide';
  root.style.cssText = 'position:fixed;inset:0;z-index:3000;pointer-events:none;font-family:Arial,sans-serif';

  const img = document.createElement('img');
  img.src = srcs[0];
  img.alt = 'Oper';
  // Frames are 595x421; he stands in the lower-middle of each frame.
  img.style.cssText = 'position:absolute;left:0;bottom:0;width:min(40vw,440px);max-height:72vh;object-fit:contain;object-position:left bottom;height:auto;pointer-events:none;filter:drop-shadow(3px 6px 6px rgba(0,0,0,0.45))';
  root.appendChild(img);

  const bubble = document.createElement('div');
  bubble.style.cssText = [
    'position:absolute', 'left:min(27vw,300px)', 'bottom:min(22vw,230px)',
    'max-width:min(50vw,440px)', 'background:#fff', 'color:#222', 'border:3px solid #222',
    'border-radius:16px', 'padding:12px 14px', 'box-shadow:4px 6px 0 rgba(0,0,0,0.35)',
    'font-size:clamp(12px,1.9vw,18px)', 'line-height:1.3', 'pointer-events:auto', 'display:none',
  ].join(';');
  const text = document.createElement('div');
  const btns = document.createElement('div');
  btns.style.cssText = 'display:flex;gap:8px;justify-content:flex-end;margin-top:10px;flex-wrap:wrap';
  const mkBtn = (label: string, bg: string) => {
    const b = document.createElement('button');
    b.textContent = label;
    b.style.cssText = `background:${bg};color:#111;border:2px solid #222;border-radius:10px;padding:6px 12px;font:bold clamp(12px,2vw,16px) Arial;cursor:pointer`;
    btns.appendChild(b);
    return b;
  };
  const replayBtn = mkBtn('🔊', '#e8e8e8');
  const skipBtn = mkBtn('Skip', '#e8e8e8');
  const nextBtn = mkBtn('Next ▶', '#ffcc00');
  bubble.append(text, btns);
  root.appendChild(bubble);
  document.body.appendChild(root);

  // Oper's voice: a smooth boy-sounding voice. Phones and computers have different voices,
  // so try the nicest male English voices first (iPhone/Mac: Aaron, Reed, Eddy...; Edge:
  // the "Natural" ones; Chrome: Google UK English Male). Never the silly novelty voices.
  const NICE_BOY_VOICES = [
    'Aaron', 'Evan', 'Nathan', 'Tom', 'Reed', 'Eddy', 'Rocko', 'Alex', 'Arthur', 'Daniel', 'Gordon', 'Oliver',
    'Microsoft Guy', 'Microsoft Andrew', 'Microsoft Brian', 'Microsoft Christopher', 'Microsoft Eric',
    'Google UK English Male', 'Microsoft David', 'Microsoft Mark', 'Rishi',
  ];
  const NOVELTY = /Albert|Bad News|Bahh|Bells|Boing|Bubbles|Cellos|Wobble|Fred|Good News|Jester|Junior|Organ|Superstar|Ralph|Trinoids|Whisper|Zarvox|Deranged|Hysterical|Pipe|Grandpa|Grandma/i;
  let chosen: SpeechSynthesisVoice | undefined;
  const pickVoice = (): SpeechSynthesisVoice | undefined => {
    if (chosen) return chosen;
    const vs = (synth?.getVoices() ?? []).filter(v => /^en/i.test(v.lang) && !NOVELTY.test(v.name));
    if (!vs.length) return undefined;
    const score = (v: SpeechSynthesisVoice) => {
      const i = NICE_BOY_VOICES.findIndex(n => v.name.startsWith(n));
      let sc = i < 0 ? 0 : 100 - i;
      if (/Natural|Premium|Enhanced|Neural/i.test(v.name)) sc += 30; // the smoothest versions
      if (/en[-_]US/i.test(v.lang)) sc += 5;
      return sc;
    };
    const best = [...vs].sort((a, b) => score(b) - score(a))[0];
    if (score(best) > 0) chosen = best;
    return best;
  };
  synth?.getVoices(); // voices load in the background on some browsers
  if (synth) synth.onvoiceschanged = () => { chosen = undefined; };

  const speakRobot = (s: string) => {
    if (!synth) return;
    synth.cancel();
    const u = new SpeechSynthesisUtterance(s);
    const v = pickVoice();
    if (v) { u.voice = v; u.lang = v.lang; }
    u.rate = 0.95;  // a touch slower sounds smoother
    u.pitch = 1.2;  // a bit higher so he sounds like a boy, not a grown-up
    synth.speak(u);
  };

  // Say a line: play the recording; if it can't load, the built-in voice reads it.
  // (If the browser blocks sound until a tap, the 🔊 button plays it.)
  const speak = (i: number) => {
    stopClip();
    synth?.cancel();
    const a = clips.get(script[i].clip);
    if (!a || a.error) { speakRobot(script[i].text); return; }
    playing = a;
    a.currentTime = 0;
    a.onerror = () => { if (playing === a && lineIdx === i) { playing = null; speakRobot(script[i].text); } };
    a.play().catch(() => { /* blocked until a tap — the text is still in the bubble */ });
  };

  // Is he talking right now? While his recording (or the built-in voice) plays. If nothing
  // could play, for about as long as reading the line takes, so his mouth still moves.
  let spokeOnce = false;
  const isTalking = () => {
    if (lineIdx < 0) return false;
    if (playing && !playing.paused && !playing.ended) return true;
    if (synth?.speaking) return true;
    if (spokeOnce) return false;
    return Date.now() - lineStart < 600 + script[lineIdx].text.length * 55;
  };

  const showLine = (i: number) => {
    lineIdx = i;
    lineStart = Date.now();
    spokeOnce = false;
    text.textContent = script[i].text;
    nextBtn.textContent = i === script.length - 1 ? "Let's go!" : 'Next ▶';
    bubble.style.display = 'block';
    speak(i);
  };

  const finish = () => {
    localStorage.setItem(SEEN_KEY, '1');
    handle.destroy();
  };

  nextBtn.onclick = () => {
    if (lineIdx >= script.length - 1) finish();
    else showLine(lineIdx + 1);
  };
  skipBtn.onclick = finish;
  replayBtn.onclick = () => { if (lineIdx >= 0) showLine(lineIdx); };

  // Walk-in, then start talking.
  let frame = 0;
  introTimer = window.setInterval(() => {
    frame++;
    if (frame < INTRO_FRAMES) { img.src = srcs[frame]; return; }
    window.clearInterval(introTimer);
    introTimer = 0;
    img.src = closedSrc;
    showLine(0);
  }, 1000 / INTRO_FPS);

  // Flap the mouth while he talks.
  talkTimer = window.setInterval(() => {
    if (destroyed || introTimer) return;
    if (synth?.speaking || (playing && !playing.paused)) spokeOnce = true;
    const talking = isTalking();
    mouthOpen = talking ? !mouthOpen : false;
    img.src = mouthOpen ? openSrc : closedSrc;
  }, 150);

  const handle: GuideHandle = {
    destroy(resumeMusic = true) {
      if (destroyed) return;
      destroyed = true;
      holdMenuMusic(false, resumeMusic);
      if (introTimer) window.clearInterval(introTimer);
      window.clearInterval(talkTimer);
      synth?.cancel();
      stopClip();
      root.remove();
      if (current === handle) current = null;
    },
  };
  current = handle;
  return handle;
}

// Called when leaving the screen: close Oper without starting the music back up.
export function hideGuide(): void {
  current?.destroy(false);
}
