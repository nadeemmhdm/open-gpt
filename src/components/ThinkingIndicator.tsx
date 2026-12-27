import { useEffect, useState } from 'react';

const STEPS: Record<string, string[]> = {
  calculating: ['Reading the numbers', 'Calculating', 'Checking the result'],
  searching: ['Searching the web', 'Reading sources', 'Picking what matters'],
  coding: ['Reading your code', 'Planning the solution', 'Writing code'],
  default: ['Thinking', 'Connecting ideas', 'Writing your answer'],
};

export function ThinkingIndicator({ phase, status }: { phase?: string; status?: string }) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, []);
  const key = phase && STEPS[phase] ? phase : 'default';
  const steps = STEPS[key];
  const label = (status || steps[Math.min(Math.floor(tick / 3), steps.length - 1)]).replace(/\.{1,3}$|…$/, '');
  return (
    <div className="py-2 flex items-center gap-3 text-sm" role="status">
      <span className={`think think-${key}`} aria-hidden="true"><i /><i /><i /></span>
      <span key={label} className="think-label">{label}…</span>
      {tick >= 3 && <span className="text-[11px] text-[var(--text-muted)]" aria-hidden="true">{tick}s</span>}
    </div>
  );
}
