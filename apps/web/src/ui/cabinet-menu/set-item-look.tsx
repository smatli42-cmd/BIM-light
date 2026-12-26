// Vzhled panelu, sedáku a opěráku: řádek Vzor s obrázkem otevře mřížku vzorů, Potah mění jen tenhle kus.
import type { Item } from '@bim-light/core';
import { openMenuPage } from '../../session/cabinet-menu.ts';
import { Num } from '../cabinet-panel/fields.tsx';
import { MaterialRow } from '../item-place/MaterialRow.tsx';
import { PATTERNS, PATTERN_TILES, tileOf, type PatternTile } from '../item-place/patterns.ts';
import type { MenuCtx } from './ctx.ts';
import { FN } from './fn-texts.ts';
import { Row, Section } from './parts.tsx';
import { Pic } from './Pic.tsx';

export const PATTERN_PAGE = 'vzorPanelu';
const nameOf = (id: PatternTile) => FN[id].name.replace('\u00ad', '');

/** Malá mřížka vzorů bez textu; název je v bublině a pro čtečku. */
export const PatternGrid = (p: { value: PatternTile; on: (id: PatternTile) => void }) => (
  <div class="cm-dl vzory" role="group" aria-label="Vzor">
    {PATTERN_TILES.map((id) => (
      <button
        key={id}
        type="button"
        class="cp-b cm-t"
        data-testid={`cm-vzor-${id}`}
        title={nameOf(id)}
        aria-label={nameOf(id)}
        aria-pressed={id === p.value}
        onClick={() => p.on(id)}
      >
        <Pic name={id} />
      </button>
    ))}
  </div>
);

export const setItem = ({ s }: MenuCtx, it: Item, params: Item['params']) =>
  s.run('item.update', { itemId: it.id, params });

/** Číslo jednoho parametru kusu. */
export const ParamNum = (p: { x: MenuCtx; it: Item; k: string; label: string }) => (
  <Num
    label={p.label}
    testid={`cm-item-${p.k}`}
    of={p.it.id}
    value={Number(p.it.params[p.k])}
    on={(v) => setItem(p.x, p.it, { [p.k]: v })}
  />
);

export function PanelLook({ x, it }: { x: MenuCtx; it: Item }) {
  const { s, c } = x;
  const id = tileOf(it.params['pattern']);
  return (
    <Section title="Vzhled">
      <Row
        testid="cm-item-pattern"
        name="Vzor"
        pic={id}
        note={nameOf(id)}
        run={() => openMenuPage(s, c, PATTERN_PAGE, 'nastavit')}
      />
      <MaterialRow
        s={s}
        testid="cm-item-fabric"
        label="Potah"
        value={s.model.itemTypes[it.typeId]?.materials['fabric']}
        on={(fabric) => s.run('item.update', { itemId: it.id, materials: { fabric } })}
      />
      <div class="cp-row3 cm-pod">
        <ParamNum x={x} it={it} k="corner" label="Zaoblení rohů" />
        <ParamNum x={x} it={it} k="edge" label="Zaoblení hran" />
        <ParamNum x={x} it={it} k="pitch" label="Rozteč vzoru" />
      </div>
    </Section>
  );
}

export const patternOn = (x: MenuCtx, it: Item) => (id: PatternTile) =>
  void setItem(x, it, { pattern: PATTERNS[id] });
