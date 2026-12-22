// Sekce Členění a otevírání: souhrn polí a křídel, změna v grafickém editoru (úpravu přímo v náhledu přidá
// 2. část – kresba pohledu na to vrací obrysy polí s cestami, window-picture/parts.ts).
import { panelsOf } from '@bim-light/core';
import { openWindowEditor } from '../../../session/window-state.ts';
import { mm } from '../../field-picture/drawing.ts';
import { Btn, Value } from '../../field-picture/parts.tsx';
import { Icon } from '../../icons/Icon.tsx';
import { picParts } from '../../window-picture/parts.ts';
import type { TypeSection } from '../shell/types.ts';
import type { TypeCtx } from './controls.tsx';
import { gridText, panelText } from './summary.ts';

const FILL = { glass: 'sklo', solid: 'plná výplň', none: 'bez výplně' } as const;

function GridBody({ c }: { c: TypeCtx }) {
  const { bars, stulps } = picParts(c.t);
  const bar = bars[0];
  const width = bar && (bar.dir === 'cols' ? bar.rect.x1 - bar.rect.x0 : bar.rect.z1 - bar.rect.z0);
  const panels = panelsOf(c.t.grid);
  return (
    <>
      <p class="fp-note" data-testid="window-grid-text">
        <b>{gridText(c.t.grid)}</b>
      </p>
      {panels.map((q, i) => (
        <Value key={i} label={panels.length > 1 ? `${i + 1}. pole` : 'Pole'} k="op" v="el">
          {panelText(q)} · {FILL[q.fill]}
        </Value>
      ))}
      {(width !== undefined || stulps.length > 0) && (
        <Value label={stulps.length ? 'Spoj křídel' : 'Šířka sloupku / příčky'} k="bar" v="el">
          {stulps.length ? 'štulp' : `${mm(width ?? 0)} mm`}
        </Value>
      )}
      <Btn testid="window-edit" kind="wide" onClick={() => openWindowEditor(c.s, c.t.id, true)}>
        <Icon name="grid" size={15} />
        Upravit členění…
      </Btn>
      <p class="fp-note">Křídla, sloupky a otevírání se mění v grafickém editoru; Hotovo tě vrátí sem.</p>
    </>
  );
}

export const gridSection = (c: TypeCtx): TypeSection => ({
  id: 'grid',
  icon: 'tiles-large',
  title: 'Členění a otevírání',
  sum: gridText(c.t.grid),
  view: 'el',
  keys: 'cols bar op glazing',
  body: () => <GridBody c={c} />,
});
