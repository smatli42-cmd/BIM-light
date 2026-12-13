// Rámeček výkresu v info boxu výkresu (připomínka uživatele 2026-12-13, za přepínačem v3b): okraje nahoře /
// dole / vlevo / vpravo, pero čáry rámečku a ořez listu – příkaz sheet.setFrame. Razítko se drží rohu rámečku.
import { sheetFrame, type Sheet } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { NumberInput } from '../NumberInput.tsx';

const SIDES = [
  ['top', 'Okraj nahoře'],
  ['bottom', 'Okraj dole'],
  ['left', 'Okraj vlevo (vazba)'],
  ['right', 'Okraj vpravo'],
] as const;

export function SheetFrameSection({ s, sh }: { s: Session; sh: Sheet }) {
  const fr = sheetFrame(sh);
  const set = (patch: Record<string, unknown>) => s.run('sheet.setFrame', { sheetIds: [sh.id], ...patch });
  return (
    <section class="elev-props-section" data-testid="sheet-frame">
      <h4>Rámeček</h4>
      {SIDES.map(([key, label]) => (
        <label class="pi-row" key={key}>
          <span class="pi-label">{label} (mm)</span>
          <NumberInput value={fr[key]} testid={`sheet-frame-${key}`} onSet={(v) => set({ [key]: v })} />
        </label>
      ))}
      <label class="pi-row">
        <span class="pi-label">Pero rámečku</span>
        <select
          data-testid="sheet-frame-pen"
          value={fr.pen ?? ''}
          onChange={(e) => {
            const v = e.currentTarget.value;
            set({ pen: v ? Number(v) : null });
          }}
        >
          <option value="">podle grafiky listu</option>
          {[1, 2, 3, 4, 5, 6, 7].map((n) => (
            <option key={n} value={n}>
              pero {n}
            </option>
          ))}
        </select>
      </label>
      <label class="pi-row">
        <span class="pi-label">Ořez listu</span>
        <input
          type="checkbox"
          data-testid="sheet-frame-trim"
          checked={fr.trimMarks}
          onChange={(e) => set({ trimMarks: e.currentTarget.checked })}
        />
      </label>
    </section>
  );
}
