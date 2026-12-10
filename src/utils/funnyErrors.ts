export interface FunnyErrorEvent {
  id: number;
  emoji: string;
  quips: string;
  detail: string;
  streak: number;
}

const SINGLE_REACTIONS = [
  { emoji: '🫠', text: 'Keyboard betrayed you!' },
  { emoji: '🤡', text: 'Finger went on vacation!' },
  { emoji: '🙈', text: 'Did your cat step on that key?' },
  { emoji: '🙃', text: 'Close... in an alternate universe!' },
  { emoji: '🦆', text: 'Quack! Wrong keycap!' },
  { emoji: '🧠', text: 'Brain picked left, finger went right!' },
  { emoji: '🦥', text: 'Slow down & check the home row!' },
  { emoji: '😵‍💫', text: 'Plot twist: wrong letter!' },
  { emoji: '🥷', text: 'Rogue finger spotted!' },
  { emoji: '👻', text: 'Ghost keystroke detected!' },
  { emoji: '🧀', text: 'Cheesy typo! Shake it off!' },
  { emoji: '🐸', text: 'Ribbit... that key hopped away!' },
];

const STREAK_REACTIONS = [
  { min: 3, emoji: '🔥', text: 'Fingers are freestyling now!' },
  { min: 5, emoji: '🚨', text: 'Call keyboard emergency services!' },
  { min: 8, emoji: '💀', text: 'RIP accuracy! Take a breath!' },
];

type Listener = (ev: FunnyErrorEvent) => void;

const listeners = new Set<Listener>();
let nextId = 1;
let errorStreak = 0;
let lastIndex = -1;

export function resetErrorStreak(): void {
  errorStreak = 0;
}

export function emitFunnyError(expected?: string, typed?: string): void {
  errorStreak++;

  let emoji = '🫠';
  let text = 'Oops! Wrong key!';

  const streakMatch = [...STREAK_REACTIONS].reverse().find((s) => errorStreak >= s.min);
  if (streakMatch) {
    emoji = streakMatch.emoji;
    text = streakMatch.text;
  } else {
    let idx = Math.floor(Math.random() * SINGLE_REACTIONS.length);
    if (idx === lastIndex) idx = (idx + 1) % SINGLE_REACTIONS.length;
    lastIndex = idx;
    emoji = SINGLE_REACTIONS[idx].emoji;
    text = SINGLE_REACTIONS[idx].text;
  }

  const formatChar = (ch?: string) => {
    if (!ch) return '';
    if (ch === ' ') return 'SPACE';
    return ch;
  };

  const detail =
    expected && typed
      ? `Wanted "${formatChar(expected)}", pressed "${formatChar(typed)}"`
      : expected
        ? `Expected "${formatChar(expected)}"`
        : 'Wrong key pressed';

  const event: FunnyErrorEvent = {
    id: nextId++,
    emoji,
    quips: text,
    detail,
    streak: errorStreak,
  };

  listeners.forEach((fn) => fn(event));
}

export function subscribeFunnyError(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
