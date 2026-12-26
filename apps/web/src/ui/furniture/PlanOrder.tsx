// Pořadí nábytku v půdorysu (STAV-zakryvani-pudorys 4): podle výšky / vždy navrchu / vždy vespod jedním klikem,
// i pro víc vybraných kusů. U jednoho kusu navíc proč je zakrytý a čím.
import { coverRow, type CoverRow, type Id, type Model, type View } from '@bim-light/core';
import { Section } from '../infobox/Section.tsx';
import { shownView } from '../../session/section-windows.ts';
import type { Session } from '../../session/session.ts';
import { Seg } from '../stair/StairFields.tsx';

const ORDERS = [
  ['auto', 'Podle výšky'],
  ['top', 'Vždy navrchu'],
  ['bottom', 'Vždy vespod'],
] as const;

const recordOf = (m: Model, id: Id) => m.cabinets[id] ?? m.items[id] ?? m.worktops[id];

const ABOVE = {
  cover: 'Celý nad rovinou řezu: styl ho kreslí plně a zakrývá spodní kusy.',
  dashed: 'Celý nad rovinou řezu: styl ho kreslí čárkovaně a nezakrývá.',
  none: 'Celý nad rovinou řezu: styl ho v půdorysu nekreslí.',
} as const;

/** Věta „proč“: čím je kus v půdorysu zakrytý. */
export function coverText(r: CoverRow): string {
  if (r.state === 'notDrawn') return ABOVE.none;
  const above = r.aboveCutPlane ? ` ${ABOVE[r.aboveCutPlane]}` : '';
  if (r.state === 'visible') return `V půdorysu je celý vidět.${above}`;
  const by = r.coveredBy.slice(0, 3).map((o) => {
    const name = [o.mark, o.name].filter(Boolean).join(' ');
    return o.reason === 'order' ? `${name} (má přednost)` : `${name} (výška ${o.top} mm)`;
  });
  const more = r.coveredBy.length > 3 ? ` a další (${r.coveredBy.length - 3})` : '';
  const how = r.state === 'covered' ? 'Zakrytý' : `Zčásti zakrytý (${r.percent} %)`;
  return `${how}: ${by.join(', ')}${more}. Vlastní výška ${r.top} mm.${above}`;
}

function Why({ m, view, id }: { m: Model; view: View; id: Id }) {
  const row = coverRow(m, view, id);
  return (
    row && (
      <p class="hint" data-testid="plan-order-why">
        {coverText(row)}
      </p>
    )
  );
}

export function PlanOrder({ s, ids }: { s: Session; ids: readonly Id[] }) {
  const m = s.model;
  const pieces = ids.flatMap((id) => recordOf(m, id) ?? []);
  const [first] = pieces;
  if (!first) return null;
  const orders = new Set(pieces.map((x) => x.planOrder ?? 'auto'));
  const [value = 'auto'] = orders;
  const view = m.views[shownView(s).id];
  return (
    <Section
      title="Pořadí v půdorysu"
      info="Kde se kusy překrývají, vyšší zakryje nižší. Pořadí jde u kusu změnit; platí ve všech půdorysech."
    >
      <Seg
        testid="plan-order"
        value={orders.size === 1 ? value : ''}
        items={ORDERS}
        on={(order) => s.run('furniture.setPlanOrder', { elementIds: pieces.map((x) => x.id), order })}
      />
      {pieces.length === 1 && view?.storeyId === first.storeyId && <Why m={m} view={view} id={first.id} />}
    </Section>
  );
}

/** Sekce nad výběrem (skříně, předměty, pracovní desky). */
export const SelectedPlanOrder = ({ s }: { s: Session }) => <PlanOrder s={s} ids={s.selection.ids()} />;
