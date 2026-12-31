// Volby kót a stěn, které dřív byly jen na pravém tlačítku (kontrola-menu 3): řádek běžných tlačítek.
import { useMemo } from 'preact/hooks';
import type { Id, Wall } from '@bim-light/core';
import { dimItems } from '../../interaction/tools/select/dim-items.ts';
import { arcDimItems, straightenItems, wholeWallItems } from '../../interaction/tools/select/wall-items.ts';
import type { Session } from '../../session/session.ts';
import { currentTab } from '../../session/tabs.ts';
import { is3DFocused } from '../../view3d/state.ts';
import { Button } from '../kit/Button.tsx';
import { Section } from './Section.tsx';

type Item = { readonly id: string; readonly label: string; readonly action: () => void };

const Items = ({ items, prefix }: { items: readonly Item[]; prefix: string }) => (
  <div class="btn-row ib-items">
    {items.map((i) => (
      <Button key={i.id} testid={`${prefix}-${i.id}`} onClick={i.action}>
        {i.label}
      </Button>
    ))}
  </div>
);

/** Vybrané kóty: strana, číslo, rovnoměrné rozdělení, vyjmutí ze skupiny. */
export function SelectedDimItems({ s }: { s: Session }) {
  const ids = s.selection.dims;
  const items = useMemo(() => dimItems(s, ids), [s.model, ids.join()]);
  return items.length ? <Items items={items} prefix="sel-dims" /> : null;
}

/** Kóty patří půdorysu: v řezu, na výkrese a ve 3D by přibyly tam, kde je uživatel nevidí. */
export function inPlan(s: Session): boolean {
  const w = s.windows[s.active];
  return !is3DFocused(s) && (!w || currentTab(s, w).kind === 'plan');
}

/** Vybrané otvory: šířkové kóty, otvory jedné stěny v jedné řadě (návrhy 12-30 A7; příkaz dimension.openings). */
export function dimensionOpenings(s: Session, openingIds: readonly Id[]) {
  s.run('dimension.openings', { openingIds, viewId: s.viewId });
}

export function OpeningDimButton({ s, ids }: { s: Session; ids: readonly Id[] }) {
  if (!ids.length || !inPlan(s)) return null;
  return (
    <Button
      testid="openings-dim"
      title="Kóta šířky každého vybraného otvoru; otvory jedné stěny v jedné řadě"
      onClick={() => dimensionOpenings(s, ids)}
    >
      Okótovat otvory
    </Button>
  );
}

/** Vybraná stěna: okótovat celou, u obloukové vyrovnat a kóta poloměru a tětivy. */
export function WallDimSection({ s, walls }: { s: Session; walls: readonly Wall[] }) {
  const ids = walls.map((w) => w.id);
  const plan = inPlan(s);
  const items = useMemo(() => {
    const [one] = ids.length === 1 ? ids : [];
    const dims = one && plan ? [...wholeWallItems(s, one), ...arcDimItems(s, one)] : [];
    return [...dims, ...straightenItems(s, ids)];
  }, [s.model, s.viewId, plan, ids.join()]);
  if (!items.length) return null;
  return (
    <Section title={items.some((i) => i.id === 'straighten') ? 'Kóty a oblouk' : 'Kóty'} testid="wall-dims">
      <Items items={items} prefix="wall" />
    </Section>
  );
}
