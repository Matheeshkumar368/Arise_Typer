import { escapeHtml, loadSettings } from './storage.js';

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

let errorStreak = 0;
let lastIndex = -1;
let hideTimer = null;

function formatChar(ch) {
  if (!ch) return '';
  if (ch === ' ') return 'SPACE';
  return ch;
}

export function resetErrorStreak() {
  errorStreak = 0;
}

export function clearFunnyErrorPopup() {
  const container = document.getElementById('funny-error-popup');
  if (container) {
    container.classList.add('is-hidden');
    container.innerHTML = '';
  }
}

export function emitFunnyError(expected, typed) {
  const settings = loadSettings();
  if (!settings.funnyErrorPopups) return;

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

  const detail =
    expected && typed
      ? `Wanted "${formatChar(expected)}", pressed "${formatChar(typed)}"`
      : expected
        ? `Expected "${formatChar(expected)}"`
        : 'Wrong key pressed';

  const container = document.getElementById('funny-error-popup');
  if (!container) return;

  const streakHtml =
    errorStreak > 1
      ? `<span class="font-mono-tabular" style="font-size:11px;font-weight:700;color:#fbbf24;">×${errorStreak}</span>`
      : '';

  container.classList.remove('is-hidden');
  container.innerHTML = `
    <div class="funny-error-pop">
      <span style="font-size:1.875rem;line-height:1;user-select:none;" aria-hidden="true">${emoji}</span>
      <div>
        <div style="display:flex;align-items:center;gap:0.5rem;">
          <span class="font-display" style="font-size:0.875rem;font-weight:700;color:#fecdd3;">${escapeHtml(text)}</span>
          ${streakHtml}
        </div>
        <div class="font-mono-tabular" style="margin-top:0.15rem;font-size:0.6875rem;color:rgba(253,164,175,0.85);">
          ${escapeHtml(detail)}
        </div>
      </div>
    </div>
  `;

  if (hideTimer !== null) clearTimeout(hideTimer);
  hideTimer = window.setTimeout(() => {
    clearFunnyErrorPopup();
  }, 1450);
}
