// Mřížka v nabídce přichytávání (revize rozhraní R5): zapnutí a rozteč patří
// k přichytávání, ne do info boxu (katalog kreslení 2.6; Rozhodl Code R5).
import type { Session } from '../../session/session.ts';
import { gridMemo } from '../infobox/grid-step.ts';
import { Input } from '../kit/Input.tsx';

export function GridItems({ s }: { s: Session }) {
  const on = s.options.grid > 0;
  const set = (v: number) => ((s.options.grid = v), s.changed());
  return (
    <div class="bar-sec">
      <div class="bar-sec-title">Mřížka</div>
      <button
        role="menuitemcheckbox"
        aria-checked={on}
        data-testid="opt-grid"
        class={on ? 'on' : ''}
        onClick={() => set(on ? 0 : gridMemo.step)}
      >
        <span class="check-mark">{on ? '✓' : ''}</span>
        Přichytávat k mřížce
      </button>
      {on && (
        <label class="grid-step">
          Rozteč (mm)
          <Input
            data-testid="opt-grid-step"
            type="number"
            min={10}
            step={10}
            value={s.options.grid}
            onChange={(e) => set((gridMemo.step = Math.max(10, Number(e.currentTarget.value) || 100)))}
          />
        </label>
      )}
    </div>
  );
}
