// Volby trvalé kóty společné pro info box a pravé tlačítko (kontrola-menu 3; pravidla-interakce, kóty 4–8, 10):
// jen ty, které na vybrané kóty jdou. Obě místa volají tytéž příkazy.
import type { Id } from '@bim-light/core';
import { oneStep } from '../../../session/history.ts';
import type { Session } from '../../../session/session.ts';
import type { MenuItem } from '../../../session/ui-state.ts';

export interface DimItem extends MenuItem {
  readonly id: 'ungroup' | 'equalize' | 'flip' | 'center' | 'restore';
}

export function dimItems(s: Session, ids: readonly Id[]): DimItem[] {
  const dims = ids.flatMap((id) => s.model.dimensions[id] ?? []);
  const out: DimItem[] = [];
  const add = (id: DimItem['id'], label: string, action: () => void) => out.push({ id, label, action });
  const pick = (f: (d: (typeof dims)[number]) => boolean) => dims.filter(f).map((d) => d.id);

  const grouped = pick((d) => d.alignGroupId !== null);
  if (grouped.length)
    add('ungroup', 'Vyjmout ze skupiny zarovnání', () =>
      s.run('dimension.setAlignGroup', { dimensionIds: grouped, groupId: null }),
    );
  const [one] = dims;
  // Jen řada kót, která na sebe navazuje – jinak by příkaz skončil chybou.
  if (one && dims.length === 1 && one.kind === 'linear' && one.alignGroupId !== null)
    if (s.editor.preview('dimension.equalize', { dimensionId: one.id }))
      add('equalize', 'Rozdělit rovnoměrně', () => s.run('dimension.equalize', { dimensionId: one.id }));
  const sided = pick((d) => d.kind !== 'angular');
  if (sided.length)
    add('flip', 'Přepnout stranu kóty', () => s.run('dimension.flipSide', { dimensionIds: sided }));
  const shifted = pick((d) => !!d.textShift);
  if (shifted.length)
    add('center', 'Číslo kóty doprostřed', () =>
      s.run('dimension.setTextShift', { dimensionIds: shifted, shift: 0 }),
    );
  const written = pick((d) => d.textOverride !== null);
  if (written.length)
    add('restore', 'Vrátit skutečnou hodnotu', () =>
      oneStep(s, 'Vrátit skutečnou hodnotu', () => {
        for (const dimensionId of written) s.run('dimension.setText', { dimensionId, text: null });
      }),
    );
  return out;
}
