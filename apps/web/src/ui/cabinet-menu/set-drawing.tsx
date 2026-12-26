// Nastavit › Kóty a výkres, Výpisy (maketa): kóty kusu, legenda a 3D; tabulky dílců, kování a spotřebičů. Výkres kusu
// (připomínka 2026-12-26) nahradil zrušený výkres atypu (STAV-nabytek bod 82).
import { allApplianceFacts, slotOf, type Cabinet, type Model } from '@bim-light/core';
import { useState } from 'preact/hooks';
import { pickedDimOf } from '../../session/cabinet-dim-tool.ts';
import { openLegend, show3d } from '../cabinet-editor/head-actions.ts';
import { Fittings } from '../cabinet-panel/groups-adv.tsx';
import { PieceDrawingBox } from '../piece-drawing/PieceDrawingBox.tsx';
import type { MenuCtx } from './ctx.ts';
import { Fn, Grid, Note, Section, Tile } from './parts.tsx';

/** Zámek míry: vybraná kóta se zamkne hned, bez ní věta, kde zámek je. */
function lockDim({ s, c }: MenuCtx) {
  const dim = c.dims?.find((d) => d.id === pickedDimOf(c.id));
  if (!dim) return s.toast('Vyberte v kresbě vlastní kótu, nebo klikněte na zámek u jejího čísla.');
  s.run('cabinet.lockDim', { cabinetId: c.id, dimId: dim.id, segment: 0, locked: !dim.locked?.[0] });
}

export function DrawingPage({ x }: { x: MenuCtx }) {
  const { s, c } = x;
  return (
    <>
      <Grid>
        <Fn x={x} id="kota" />
        <Tile testid="cm-dim-lock" name="Zamknout míru" pic="kotaZam" run={() => lockDim(x)} />
        <Tile
          testid="cm-dims-reset"
          name="Obnovit kóty"
          pic="kotaObn"
          title="Vrátí smazané automatické kóty pohledů"
          run={() => s.run('cabinet.resetAutoDims', { cabinetId: c.id })}
        />
        <Tile testid="cm-legend" name="Legenda dílců" pic="vypis" run={() => openLegend(s)} />
        <Tile testid="cm-3d" name="Otevřít ve 3D" pic="ve3d" run={() => show3d(s, false)} />
        <Tile
          testid="cm-3d-open"
          name="Ve 3D otevřená"
          pic="ve3d"
          title="Skříně s otevřenými dvířky a povysunutými zásuvkami (jen zobrazení)"
          run={() => show3d(s, true)}
        />
      </Grid>
      <Section title="Výkres kusu">
        <PieceDrawingBox key={c.id} s={s} id={c.id} />
      </Section>
    </>
  );
}

const appliancesOf = (m: Model, c: Cabinet) =>
  allApplianceFacts(m).filter((f) => {
    const it = m.items[f.id];
    return it && slotOf(it)?.cabinetId === c.id;
  });

export function ListsPage({ x }: { x: MenuCtx }) {
  const [list, setList] = useState<'fittings' | 'appliances'>('fittings');
  const rows = appliancesOf(x.s.model, x.c);
  return (
    <>
      <Grid>
        <Tile testid="cm-parts" name="Dílce" note="tabulka pod kresbou" pic="vypis" run={x.onParts} />
        <Tile
          testid="cm-list-fittings"
          name="Kování"
          pic="hacky"
          on={list === 'fittings'}
          run={() => setList('fittings')}
        />
        <Tile
          testid="cm-list-appliances"
          name="Spotřebiče"
          pic="trouba"
          on={list === 'appliances'}
          run={() => setList('appliances')}
        />
      </Grid>
      {list === 'fittings' ? (
        <Section title="Kování">
          <div class="cm-dnes" data-testid="cm-fittings">
            <Fittings ctx={x} />
          </div>
        </Section>
      ) : (
        <Section title="Spotřebiče">
          <div data-testid="cm-appliances">
            {rows.map((f) => (
              <div key={f.id} class="cp-fit">
                <span>{f.kind}</span>
                <b>{f.mark}</b>
              </div>
            ))}
            {!rows.length && <Note>Ve skříni není žádný spotřebič.</Note>}
          </div>
        </Section>
      )}
    </>
  );
}
