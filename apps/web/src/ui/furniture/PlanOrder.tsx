// Pořadí nábytku v půdorysu (STAV-zakryvani-pudorys 4): podle výšky / vždy navrchu / vždy vespod jedním klikem,
// i pro víc vybraných kusů a pro celý typ předmětu. U jednoho kusu navíc proč je zakrytý a čím.
import {
  coverRow,
  SYMBOL_PLAN_HEIGHT,
  type CoverRow,
  type Id,
  type ItemType,
  type Model,
  type SymbolInstance,
  type View,
} from '@bim-light/core';
import { Section } from '../infobox/Section.tsx';
import { shownView } from '../../session/section-windows.ts';
import type { Session } from '../../session/session.ts';
import { Num, Seg } from '../stair/StairFields.tsx';
import { slovo } from '../../session/sada-okna.ts';

const ORDERS = [
  ['auto', 'Podle výšky'],
  ['top', 'Vždy navrchu'],
  ['bottom', 'Vždy vespod'],
] as const;
const BY_TYPE = ['type', 'Podle typu'] as const;

const recordOf = (m: Model, id: Id) => m.cabinets[id] ?? m.items[id] ?? m.worktops[id];

const ABOVE = {
  cover: slovo(
    'Celý nad rovinou řezu: styl ho kreslí plně a zakrývá spodní kusy.',
    'Celý nad rovinou řezu: sada ho kreslí plně a zakrývá spodní kusy.',
  ),
  dashed: slovo(
    'Celý nad rovinou řezu: styl ho kreslí čárkovaně a nezakrývá.',
    'Celý nad rovinou řezu: sada ho kreslí čárkovaně a nezakrývá.',
  ),
  none: slovo(
    'Celý nad rovinou řezu: styl ho v půdorysu nekreslí.',
    'Celý nad rovinou řezu: sada ho v půdorysu nekreslí.',
  ),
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

/** Volba u typu předmětu: platí pro všechny kusy typu, které nemají vlastní. */
function TypeOrder({ s, type }: { s: Session; type: ItemType }) {
  const count = Object.values(s.model.items).filter((x) => x.typeId === type.id).length;
  return (
    <>
      <p class="hint" data-testid="plan-order-type-name">
        {`Celý typ ${type.mark} (kusů: ${count})`}
      </p>
      <Seg
        testid="plan-order-of-type"
        value={type.planOrder ?? 'auto'}
        items={ORDERS}
        on={(order) => s.run('furniture.setPlanOrder', { typeIds: [type.id], order })}
      />
    </>
  );
}

/** Společná hodnota kusů; prázdná = liší se. Předmět bez vlastní volby se řídí typem, ve výběru se skříní platí ta. */
export function sharedOrder(m: Model, ids: readonly Id[], byType: boolean): string {
  const ofType = (id: Id) => m.itemTypes[m.items[id]?.typeId ?? '']?.planOrder ?? 'auto';
  const orders = new Set(ids.map((id) => recordOf(m, id)?.planOrder ?? (byType ? 'type' : ofType(id))));
  return orders.size === 1 ? [...orders].join('') : '';
}

export function PlanOrder({ s, ids }: { s: Session; ids: readonly Id[] }) {
  const m = s.model;
  const pieces = ids.flatMap((id) => recordOf(m, id) ?? []);
  const [first] = pieces;
  if (!first) return null;
  const typeIds = new Set(pieces.map((x) => m.items[x.id]?.typeId ?? ''));
  const type = typeIds.size === 1 ? m.itemTypes[[...typeIds].join('')] : undefined;
  const allItems = !typeIds.has('');
  const view = m.views[shownView(s).id];
  return (
    <Section
      title="Pořadí v půdorysu"
      info="Kde se kusy překrývají, vyšší zakryje nižší. Pořadí jde změnit u kusu i u typu předmětu, kus má přednost; platí ve všech půdorysech."
    >
      <div class={allItems ? 'plan-order-four' : ''}>
        <Seg
          testid="plan-order"
          value={sharedOrder(m, ids, allItems)}
          items={allItems ? [BY_TYPE, ...ORDERS] : ORDERS}
          on={(order) => s.run('furniture.setPlanOrder', { elementIds: pieces.map((x) => x.id), order })}
        />
      </div>
      {pieces.length === 1 && view?.storeyId === first.storeyId && <Why m={m} view={view} id={first.id} />}
      {type && <TypeOrder s={s} type={type} />}
    </Section>
  );
}

/** Pořadí značky 2D proti nábytku: nemá těleso, výšku pro pořadí podle výšky zadá uživatel. */
export function SymbolPlanOrder({ s, symbols }: { s: Session; symbols: readonly SymbolInstance[] }) {
  const [first] = symbols;
  if (!first || symbols.some((x) => x.owner.kind !== 'storey')) return null;
  const ids = symbols.map((x) => x.id);
  const orders = new Set(symbols.map((x) => x.planOrder ?? 'top'));
  const value = orders.size === 1 ? [...orders].join('') : '';
  const view = s.model.views[shownView(s).id];
  return (
    <Section
      title="Pořadí v půdorysu"
      info="Značka 2D nemá těleso. Vždy navrchu = kreslí se přes nábytek, Vždy vespod = nábytek ji zakryje, Podle výšky = zadej, jak vysoko nad podlahou značka je."
    >
      <Seg
        testid="symbol-order"
        value={value}
        items={ORDERS}
        on={(planOrder) => s.run('symbol.update', { ids, planOrder })}
      />
      {value === 'auto' && (
        <Num
          label="Výška nad podlahou (mm)"
          testid="symbol-order-height"
          value={first.planHeight ?? SYMBOL_PLAN_HEIGHT}
          on={(planHeight) => s.run('symbol.update', { ids, planHeight })}
        />
      )}
      {symbols.length === 1 && first.planOrder && view && <Why m={s.model} view={view} id={first.id} />}
    </Section>
  );
}

/** Sekce nad výběrem (skříně, předměty, pracovní desky). */
export const SelectedPlanOrder = ({ s }: { s: Session }) => <PlanOrder s={s} ids={s.selection.ids()} />;
