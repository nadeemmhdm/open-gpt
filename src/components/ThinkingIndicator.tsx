import { useEffect, useState } from 'react';

const STEPS: Record<string, string[]> = {
  calculating: ['Crunching the numbers', 'Lining up the steps', 'Double-checking the result', 'Sharpening the pencil'],
  searching: ['Searching public sources', 'Reading what came back', 'Comparing sources', 'Picking the useful parts'],
  coding: ['Reading your request', 'Sketching the logic', 'Writing the code', 'Watching for edge cases'],
  default: ['Thinking it over', 'Connecting the dots', 'Reading between the lines', 'Finding the right words', 'Shaping the answer'],
};

const GLYPHS = ['+', '×', '÷', '=', '√', 'π'];

export function ThinkingIndicator({ phase, status }: { phase?: string; status?: string }) {
  const [tick, setTick] = useState(0);
  const [start] = useState(() => Math.floor(Math.random() * 20));
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, []);
  const key = phase && STEPS[phase] ? phase : 'default';
  const steps = STEPS[key];
  // Show the engine's own status only for events the person should know about.
  const label = status?.startsWith('Switching')
    ? status.replace(/\.+$/, '')
    : steps[(start + Math.floor(tick / 3)) % steps.length];
  return (
    <div className="py-2 flex items-center gap-3 text-sm" role="status">
      {key === 'calculating' ? (
        <span className="think-glyph" aria-hidden="true">{GLYPHS[tick % GLYPHS.length]}</span>
      ) : (
        <span className={`think think-${key}`} aria-hidden="true"><i /><i /><i /></span>
      )}
      <span key={label} className="think-label">{label}…</span>
      {tick >= 3 && <span className="text-[11px] text-[var(--text-muted)]" aria-hidden="true">{tick}s</span>}
    </div>
  );
}
