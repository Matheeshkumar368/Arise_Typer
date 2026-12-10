import { useEffect, useRef, useState } from 'react';
import { subscribeFunnyError, type FunnyErrorEvent } from '../utils/funnyErrors';

interface FunnyErrorPopupProps {
  enabled: boolean;
}

export default function FunnyErrorPopup({ enabled }: FunnyErrorPopupProps) {
  const [current, setCurrent] = useState<FunnyErrorEvent | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!enabled) {
      setCurrent(null);
      return;
    }

    const unsubscribe = subscribeFunnyError((ev) => {
      setCurrent(ev);
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
      }
      timerRef.current = window.setTimeout(() => {
        setCurrent(null);
      }, 1450);
    });

    return () => {
      unsubscribe();
      if (timerRef.current !== null) clearTimeout(timerRef.current);
    };
  }, [enabled]);

  if (!enabled || !current) return null;

  return (
    <div
      key={current.id}
      aria-live="polite"
      className="pointer-events-none fixed right-4 bottom-20 z-50 sm:right-6 sm:bottom-6"
    >
      <div className="funny-error-pop flex items-center gap-3 rounded-2xl border border-rose-400/50 bg-[#161018]/95 px-4 py-3 shadow-2xl">
        <span className="text-3xl leading-none select-none" aria-hidden="true">
          {current.emoji}
        </span>
        <div>
          <div className="flex items-center gap-2">
            <span className="font-display text-sm font-bold text-rose-200">
              {current.quips}
            </span>
            {current.streak > 1 && (
              <span className="font-mono-tabular text-[11px] font-bold text-amber-400">
                ×{current.streak}
              </span>
            )}
          </div>
          <div className="mt-0.5 font-mono-tabular text-[11px] text-rose-300/80">
            {current.detail}
          </div>
        </div>
      </div>
    </div>
  );
}
