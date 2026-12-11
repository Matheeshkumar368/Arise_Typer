import { TYPING_COURSES } from './curriculum.js';
import {
  escapeHtml,
  getAllBestWpms,
  loadCourseProgress,
  loadKeyAnalytics,
} from './storage.js';

const FINGERS = [
  { id: 'l_pinky', name: 'Left Pinky', keysLabel: '1 Q A Z' },
  { id: 'l_ring', name: 'Left Ring', keysLabel: '2 W S X' },
  { id: 'l_middle', name: 'Left Middle', keysLabel: '3 E D C' },
  { id: 'l_index', name: 'Left Index', keysLabel: '4 5 R T F G V B' },
  { id: 'thumbs', name: 'Thumbs', keysLabel: 'Space' },
  { id: 'r_index', name: 'Right Index', keysLabel: '6 7 Y U H J N M' },
  { id: 'r_middle', name: 'Right Middle', keysLabel: '8 I K ,' },
  { id: 'r_ring', name: 'Right Ring', keysLabel: '9 O L .' },
  { id: 'r_pinky', name: 'Right Pinky', keysLabel: "0 - = P [ ] ; ' /" },
];

const KEYBOARD_ROWS = [
  [
    { key: '1', label: '1', finger: 'l_pinky' },
    { key: '2', label: '2', finger: 'l_ring' },
    { key: '3', label: '3', finger: 'l_middle' },
    { key: '4', label: '4', finger: 'l_index' },
    { key: '5', label: '5', finger: 'l_index' },
    { key: '6', label: '6', finger: 'r_index' },
    { key: '7', label: '7', finger: 'r_index' },
    { key: '8', label: '8', finger: 'r_middle' },
    { key: '9', label: '9', finger: 'r_ring' },
    { key: '0', label: '0', finger: 'r_pinky' },
    { key: '-', label: '-', finger: 'r_pinky' },
    { key: '=', label: '=', finger: 'r_pinky' },
  ],
  [
    { key: 'q', label: 'Q', finger: 'l_pinky' },
    { key: 'w', label: 'W', finger: 'l_ring' },
    { key: 'e', label: 'E', finger: 'l_middle' },
    { key: 'r', label: 'R', finger: 'l_index' },
    { key: 't', label: 'T', finger: 'l_index' },
    { key: 'y', label: 'Y', finger: 'r_index' },
    { key: 'u', label: 'U', finger: 'r_index' },
    { key: 'i', label: 'I', finger: 'r_middle' },
    { key: 'o', label: 'O', finger: 'r_ring' },
    { key: 'p', label: 'P', finger: 'r_pinky' },
    { key: '[', label: '[', finger: 'r_pinky' },
    { key: ']', label: ']', finger: 'r_pinky' },
  ],
  [
    { key: 'a', label: 'A', finger: 'l_pinky' },
    { key: 's', label: 'S', finger: 'l_ring' },
    { key: 'd', label: 'D', finger: 'l_middle' },
    { key: 'f', label: 'F', finger: 'l_index' },
    { key: 'g', label: 'G', finger: 'l_index' },
    { key: 'h', label: 'H', finger: 'r_index' },
    { key: 'j', label: 'J', finger: 'r_index' },
    { key: 'k', label: 'K', finger: 'r_middle' },
    { key: 'l', label: 'L', finger: 'r_ring' },
    { key: ';', label: ';', finger: 'r_pinky' },
    { key: "'", label: "'", finger: 'r_pinky' },
  ],
  [
    { key: 'z', label: 'Z', finger: 'l_pinky' },
    { key: 'x', label: 'X', finger: 'l_ring' },
    { key: 'c', label: 'C', finger: 'l_middle' },
    { key: 'v', label: 'V', finger: 'l_index' },
    { key: 'b', label: 'B', finger: 'l_index' },
    { key: 'n', label: 'N', finger: 'r_index' },
    { key: 'm', label: 'M', finger: 'r_index' },
    { key: ',', label: ',', finger: 'r_middle' },
    { key: '.', label: '.', finger: 'r_ring' },
    { key: '/', label: '/', finger: 'r_pinky' },
  ],
  [{ key: ' ', label: 'Space', finger: 'thumbs', wide: true }],
];

const KEY_TO_FINGER = {};
KEYBOARD_ROWS.flat().forEach((km) => {
  KEY_TO_FINGER[km.key] = km.finger;
});

function getTier(acc) {
  if (acc === null) {
    return {
      label: 'No Data',
      tileCls: '',
      barColor: '#334155',
      textColor: '#94a3b8',
    };
  }
  if (acc >= 95) {
    return {
      label: 'Strong',
      tileCls: 'tier-strong',
      barColor: '#34d399',
      textColor: '#34d399',
    };
  }
  if (acc >= 85) {
    return {
      label: 'Moderate',
      tileCls: 'tier-mod',
      barColor: '#fbbf24',
      textColor: '#fbbf24',
    };
  }
  return {
    label: 'Weak',
    tileCls: 'tier-weak',
    barColor: '#f43f5e',
    textColor: '#fb7185',
  };
}

export function initScores(app) {
  const root = document.getElementById('view-scores');
  let confirmReset = false;
  let selectedKey = 'f';

  function updateInspector(keyAnalytics) {
    const stat = keyAnalytics[selectedKey];
    const total = stat ? stat.hits + stat.misses : 0;
    const acc = total > 0 ? Math.round((stat.hits / total) * 100) : null;
    const avgMs = total > 0 ? Math.round(stat.totalMs / total) : null;
    const finger = FINGERS.find((f) => f.id === KEY_TO_FINGER[selectedKey])?.name || 'General';
    const tier = getTier(acc);

    const setEl = (attr, text, color) => {
      const el = root.querySelector(`[data-inspector="${attr}"]`);
      if (el) {
        el.textContent = text;
        if (color) el.style.color = color;
      }
    };

    setEl('key', selectedKey === ' ' ? 'Space' : selectedKey.toUpperCase());
    setEl('acc', acc !== null ? `${acc}%` : '—', tier.textColor);
    setEl('hits', stat ? `${stat.hits} / ${stat.misses}` : '0 / 0');
    setEl('ms', avgMs !== null ? `${avgMs} ms` : '—');
    setEl('finger', finger);

    root.querySelectorAll('[data-heatmap-key]').forEach((btn) => {
      btn.classList.toggle('is-selected', btn.getAttribute('data-heatmap-key') === selectedKey);
    });
  }

  function render() {
    const gameScores = app.getGameScores();
    const coins = app.getCoins();
    const wpmRecords = getAllBestWpms();
    const keyAnalytics = loadKeyAnalytics();
    const progress = loadCourseProgress();

    let completedCourses = 0;
    TYPING_COURSES.forEach((l) => {
      if (progress[l.id]?.completed) completedCourses++;
    });

    let hitsSum = 0;
    let totalSum = 0;
    const fingerAgg = {};
    FINGERS.forEach((f) => {
      fingerAgg[f.id] = { hits: 0, misses: 0, totalMs: 0 };
    });

    const keyList = [];
    Object.entries(keyAnalytics).forEach(([k, stat]) => {
      const total = stat.hits + stat.misses;
      if (total <= 0) return;
      hitsSum += stat.hits;
      totalSum += total;

      const finger = KEY_TO_FINGER[k];
      if (finger) {
        fingerAgg[finger].hits += stat.hits;
        fingerAgg[finger].misses += stat.misses;
        fingerAgg[finger].totalMs += stat.totalMs;
      }

      keyList.push({
        key: k,
        label: k === ' ' ? 'Space' : k.toUpperCase(),
        hits: stat.hits,
        misses: stat.misses,
        total,
        acc: Math.round((stat.hits / total) * 100),
      });
    });

    const overallAcc = totalSum > 0 ? Math.round((hitsSum / totalSum) * 100) : null;
    const fingerStats = FINGERS.map((f) => {
      const agg = fingerAgg[f.id];
      const total = agg.hits + agg.misses;
      const acc = total > 0 ? Math.round((agg.hits / total) * 100) : null;
      return { ...f, hits: agg.hits, misses: agg.misses, total, acc };
    });

    const weakKeys = keyList
      .filter((item) => item.key !== ' ' && (item.misses > 0 || item.acc < 95))
      .sort((a, b) => a.acc - b.acc || b.misses - a.misses)
      .slice(0, 6);

    const resetBtnHtml = !confirmReset
      ? `<button type="button" id="scores-reset-ask" class="btn-outline-danger">🗑 Reset All Data</button>`
      : `
        <div style="display:flex;gap:0.5rem;">
          <button type="button" id="scores-reset-confirm" class="btn-danger">Confirm Reset</button>
          <button type="button" id="scores-reset-cancel" class="btn-secondary btn-sm">Cancel</button>
        </div>
      `;

    const heatmapRowsHtml = KEYBOARD_ROWS.map((row, rIdx) => {
      const rowCls = rIdx === 1 ? 'r1' : rIdx === 2 ? 'r2' : rIdx === 3 ? 'r3' : '';
      const keysHtml = row
        .map((km) => {
          const st = keyAnalytics[km.key];
          const total = st ? st.hits + st.misses : 0;
          const acc = total > 0 ? Math.round((st.hits / total) * 100) : null;
          const tier = getTier(acc);
          const isBump = km.key === 'f' || km.key === 'j';
          return `
            <button
              type="button"
              class="heatmap-tile ${km.wide ? 'is-wide' : ''} ${tier.tileCls} ${selectedKey === km.key ? 'is-selected' : ''}"
              data-heatmap-key="${escapeHtml(km.key)}"
            >
              <span style="font-size:0.875rem;font-weight:700;line-height:1;">${escapeHtml(km.label)}</span>
              <span style="margin-top:0.25rem;font-size:0.625rem;line-height:1;opacity:0.85;">${acc !== null ? `${acc}%` : '—'}</span>
              ${isBump ? '<span class="home-bump" aria-hidden="true"></span>' : ''}
            </button>
          `;
        })
        .join('');
      return `<div class="kb-row ${rowCls}">${keysHtml}</div>`;
    }).join('');

    const fingersHtml = fingerStats
      .map((f) => {
        const tier = getTier(f.acc);
        return `
          <div class="inset-card">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;">
              <span style="font-size:0.875rem;font-weight:600;color:#fff;">${escapeHtml(f.name)}</span>
              <span class="font-mono-tabular" style="font-size:0.75rem;font-weight:700;color:${tier.textColor};">
                ${f.acc !== null ? `${f.acc}% · ${tier.label}` : tier.label}
              </span>
            </div>
            <div class="progress-track" style="margin-top:0.5rem;height:0.5rem;">
              <div style="height:100%;width:${f.acc ?? 0}%;background:${tier.barColor};transition:width 0.3s ease;"></div>
            </div>
            <div class="font-mono-tabular" style="margin-top:0.5rem;display:flex;justify-content:space-between;font-size:0.6875rem;color:var(--tpl-text-muted);">
              <span>Keys: ${escapeHtml(f.keysLabel)}</span>
              <span>${f.total > 0 ? `${f.total} tries · ${f.misses} miss` : '0 attempts'}</span>
            </div>
          </div>
        `;
      })
      .join('');

    const weakHtml =
      weakKeys.length === 0
        ? `
          <div class="inset-card" style="margin-top:1rem;font-size:0.75rem;line-height:1.55;color:var(--tpl-text-muted);">
            ${
              totalSum === 0
                ? 'Once you complete typing drills, keys below 95% accuracy will appear here for targeted practice.'
                : 'All tested keys are currently at 95% accuracy or higher.'
            }
          </div>
        `
        : `
          <div style="margin-top:1rem;">
            ${weakKeys
              .map((wk) => {
                const tier = getTier(wk.acc);
                return `
                  <div style="display:flex;align-items:center;justify-content:space-between;padding:0.6rem 0;border-bottom:1px solid var(--tpl-border);font-size:0.875rem;">
                    <div style="display:flex;align-items:center;gap:0.75rem;">
                      <span class="inset-card font-mono-tabular" style="padding:0.25rem 0.6rem;font-weight:700;color:#fff;">${escapeHtml(wk.label)}</span>
                      <span class="font-mono-tabular" style="font-size:0.75rem;color:var(--tpl-text-muted);">${wk.misses} miss / ${wk.total} tries</span>
                    </div>
                    <span class="font-mono-tabular" style="font-weight:700;color:${tier.textColor};">${wk.acc}%</span>
                  </div>
                `;
              })
              .join('')}
          </div>
        `;

    const wpmListHtml =
      wpmRecords.length === 0
        ? `<div style="padding:2.5rem 0;text-align:center;font-size:0.875rem;color:var(--tpl-text-muted);">Complete a typing session to record your first Best WPM.</div>`
        : `
          <div style="margin-top:1rem;">
            ${wpmRecords
              .map(
                (row) => `
              <div style="display:flex;align-items:center;justify-content:space-between;padding:0.75rem 0;border-bottom:1px solid var(--tpl-border);font-size:0.875rem;">
                <span style="text-transform:capitalize;color:#e2e8f0;">${escapeHtml(row.label)}</span>
                <span class="font-mono-tabular text-accent" style="font-weight:700;">${row.wpm} WPM</span>
              </div>
            `,
              )
              .join('')}
          </div>
        `;

    root.innerHTML = `
      <div class="container page-wrap">
        <div class="page-header">
          <div>
            <h1>Analytics &amp; Scoreboard</h1>
            <p>Finger accuracy breakdown, keyboard heat map, and high scores saved locally.</p>
          </div>
          ${resetBtnHtml}
        </div>

        <div class="metrics-4">
          <div class="surface-card">
            <div style="font-size:0.75rem;color:var(--tpl-text-muted);">Courses &amp; Keystrokes</div>
            <div class="font-mono-tabular text-accent" style="margin-top:0.5rem;font-size:1.875rem;font-weight:700;">${completedCourses}/${TYPING_COURSES.length}</div>
            <div class="font-mono-tabular" style="margin-top:0.25rem;font-size:0.75rem;color:var(--tpl-text-muted);">${totalSum} Keys (${overallAcc !== null ? `${overallAcc}%` : '—'}) · ${coins} Coins</div>
          </div>
          <div class="surface-card">
            <div style="font-size:0.75rem;color:var(--tpl-text-muted);">Castle Typing War</div>
            <div class="font-mono-tabular text-amber" style="margin-top:0.5rem;font-size:1.875rem;font-weight:700;">${gameScores.castleWins} Wins</div>
            <div class="font-mono-tabular" style="margin-top:0.25rem;font-size:0.75rem;color:var(--tpl-text-muted);">${gameScores.castleMatches} Matches · Best ${gameScores.castleBestWpm || '—'} WPM</div>
          </div>
          <div class="surface-card">
            <div style="font-size:0.75rem;color:var(--tpl-text-muted);">Meteor Word Defense 2D</div>
            <div class="font-mono-tabular text-white" style="margin-top:0.5rem;font-size:1.875rem;font-weight:700;">${gameScores.defenseBestScore}</div>
            <div class="font-mono-tabular" style="margin-top:0.25rem;font-size:0.75rem;color:var(--tpl-text-muted);">Best Wave ${gameScores.defenseBestWave}</div>
          </div>
          <div class="surface-card">
            <div style="font-size:0.75rem;color:var(--tpl-text-muted);">Vector Type 3D</div>
            <div class="font-mono-tabular text-emerald" style="margin-top:0.5rem;font-size:1.875rem;font-weight:700;">${gameScores.vector3dBestScore}</div>
            <div class="font-mono-tabular" style="margin-top:0.25rem;font-size:0.75rem;color:var(--tpl-text-muted);">Best Wave ${gameScores.vector3dBestWave}</div>
          </div>
        </div>

        <section class="surface-card" style="margin-top:2rem;">
          <div class="page-header" style="padding-bottom:1rem;">
            <div>
              <h2 style="font-size:1.25rem;font-weight:700;color:#fff;">Key Accuracy Heat Map</h2>
              <p style="font-size:0.75rem;">Select any key to inspect hits, misses, and average response latency.</p>
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:1rem;font-size:0.75rem;color:#cbd5e1;">
              <span><span style="display:inline-block;width:10px;height:10px;border-radius:2px;background:#34d399;margin-right:4px;"></span>Strong ≥95%</span>
              <span><span style="display:inline-block;width:10px;height:10px;border-radius:2px;background:#fbbf24;margin-right:4px;"></span>Moderate 85–94%</span>
              <span><span style="display:inline-block;width:10px;height:10px;border-radius:2px;background:#f43f5e;margin-right:4px;"></span>Weak &lt;85%</span>
              <span><span style="display:inline-block;width:10px;height:10px;border-radius:2px;background:#334155;margin-right:4px;"></span>Untested</span>
            </div>
          </div>

          ${
            totalSum === 0
              ? `
              <div class="inset-card" style="margin-top:1rem;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:0.75rem;border-color:rgba(6,182,212,0.25);">
                <span style="font-size:0.875rem;color:#cbd5e1;">No keystrokes recorded yet. Type in the Typing Trainer or Castle Typing War to populate your heat map.</span>
                <button type="button" id="scores-start-typing" class="btn-primary btn-sm">Start Typing</button>
              </div>
            `
              : ''
          }

          <div class="keyboard-scroll" style="margin-top:1.5rem;">
            <div class="keyboard-rows" style="min-width:640px;max-width:48rem;">${heatmapRowsHtml}</div>
          </div>

          <div class="inspector-grid">
            <div><div style="font-size:0.6875rem;color:var(--tpl-text-muted);">Selected Key</div><div class="font-mono-tabular" style="margin-top:0.25rem;font-size:1.125rem;font-weight:700;color:#fff;" data-inspector="key">F</div></div>
            <div><div style="font-size:0.6875rem;color:var(--tpl-text-muted);">Accuracy</div><div class="font-mono-tabular" style="margin-top:0.25rem;font-size:1.125rem;font-weight:700;" data-inspector="acc">—</div></div>
            <div><div style="font-size:0.6875rem;color:var(--tpl-text-muted);">Hits / Misses</div><div class="font-mono-tabular" style="margin-top:0.25rem;font-size:1.125rem;font-weight:700;color:#fff;" data-inspector="hits">0 / 0</div></div>
            <div><div style="font-size:0.6875rem;color:var(--tpl-text-muted);">Avg Latency</div><div class="font-mono-tabular text-accent" style="margin-top:0.25rem;font-size:1.125rem;font-weight:700;" data-inspector="ms">—</div></div>
            <div><div style="font-size:0.6875rem;color:var(--tpl-text-muted);">Assigned Finger</div><div style="margin-top:0.25rem;font-size:0.875rem;font-weight:600;color:#e2e8f0;" data-inspector="finger">Left Index</div></div>
          </div>
        </section>

        <div class="analytics-split">
          <section class="surface-card">
            <h2 style="font-size:1.25rem;font-weight:700;color:#fff;">Finger Accuracy Breakdown</h2>
            <p style="margin-top:0.25rem;font-size:0.75rem;color:var(--tpl-text-muted);">Performance grouped by standard touch-typing finger assignments.</p>
            <div class="finger-grid">${fingersHtml}</div>
          </section>

          <section class="surface-card" style="display:flex;flex-direction:column;justify-content:space-between;">
            <div>
              <h2 style="font-size:1.25rem;font-weight:700;color:#fff;">Weakest Keys</h2>
              <p style="margin-top:0.25rem;font-size:0.75rem;color:var(--tpl-text-muted);">Keys with the lowest accuracy or highest error frequency.</p>
              ${weakHtml}
            </div>
            <button type="button" id="scores-practice-weak" class="btn-amber full-width" style="margin-top:1.5rem;" ${weakKeys.length === 0 ? 'disabled' : ''}>
              Practice Weak Keys
            </button>
          </section>
        </div>

        <section class="surface-card" style="margin-top:2rem;">
          <div class="page-header" style="padding-bottom:1rem;">
            <h2 style="font-size:1.25rem;font-weight:700;color:#fff;">Typing Speed Records</h2>
            <button type="button" id="scores-go-trainer" class="text-accent" style="font-size:0.75rem;font-weight:600;">Go to Typing Trainer →</button>
          </div>
          ${wpmListHtml}
        </section>
      </div>
    `;

    updateInspector(keyAnalytics);

    document.getElementById('scores-reset-ask')?.addEventListener('click', () => {
      confirmReset = true;
      render();
    });
    document.getElementById('scores-reset-cancel')?.addEventListener('click', () => {
      confirmReset = false;
      render();
    });
    document.getElementById('scores-reset-confirm')?.addEventListener('click', () => {
      app.resetAllScores();
      confirmReset = false;
      render();
    });

    document.getElementById('scores-start-typing')?.addEventListener('click', () => app.navigate('trainer'));
    document.getElementById('scores-go-trainer')?.addEventListener('click', () => app.navigate('trainer'));

    root.querySelectorAll('[data-heatmap-key]').forEach((btn) => {
      const k = btn.getAttribute('data-heatmap-key');
      btn.addEventListener('click', () => {
        selectedKey = k;
        updateInspector(keyAnalytics);
      });
      btn.addEventListener('mouseenter', () => {
        selectedKey = k;
        updateInspector(keyAnalytics);
      });
    });

    document.getElementById('scores-practice-weak')?.addEventListener('click', () => {
      if (weakKeys.length > 0) {
        app.practiceWeakKeys(weakKeys.map((w) => w.key));
      }
    });
  }

  return { render };
}
