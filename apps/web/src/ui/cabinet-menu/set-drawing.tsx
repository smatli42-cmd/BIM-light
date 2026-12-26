// Nastavit › Kóty a výkres, Výpisy (maketa): kóty kusu, kóty po dílcích v pohledech, výkres na list, legenda a 3D; tabulky
// dílců, kování a spotřebičů.
import {
  allApplianceFacts,
  drawingSections,
  drawingSheetOf,
  slotOf,
  type Cabinet,
  type Model,
} from '@bim-light/core';
import { useState } from 'preact/hooks';
import { pickedDimOf } from '../../session/cabinet-dim-tool.ts';
import { openSheet } from '../../session/section-windows.ts';
import { openLegend, show3d } from '../cabinet-editor/head-actions.ts';
import { Fittings } from '../cabinet-panel/groups-adv.tsx';
import type { MenuCtx } from './ctx.ts';
import { Fn, Grid, Note, Section, Tile } from './parts.tsx';

/** Zámek míry: vybraná kóta se zamkne hned, bez ní věta, kde zámek je. */
function lockDim({ s, c }: MenuCtx) {
  const dim = c.dims?.find((d) => d.id === pickedDimOf(c.id));
  if (!dim) return s.toast('Vyberte v kresbě vlastní kótu, nebo klikněte na zámek u jejího čísla.');
  s.run('cabinet.lockDim', { cabinetId: c.id, dimId: dim.id, segment: 0, locked: !dim.locked?.[0] });
}

/** Mají všechny pohledy výkresu kusu kóty po dílcích? */
function chained(m: Model, c: Cabinet): boolean {
  const ids = drawingSections(m, c);
  return ids.length > 0 && ids.every((id) => m.sections[id]?.cabinetChains);
}

function chains({ s, c }: MenuCtx) {
  const on = !chained(s.model, c);
  const had = drawingSections(s.model, c).length > 0;
  if (!s.run('cabinet.setViewChains', { cabinetId: c.id, chains: on }).ok) return;
  s.toast(
    on
      ? `Pohledy výkresu ${c.mark} mají kóty po dílcích i po čelech.${had ? '' : ' Pohledy jsou nové, ve složce Atypy.'}`
      : `Pohledy výkresu ${c.mark} mají jen hlavní kóty.`,
  );
}

function toSheet({ s, c }: MenuCtx) {
  const had = drawingSheetOf(s.model, c);
  if (!s.run('cabinet.createDrawingSheet', { cabinetId: c.id }).ok) return;
  const now = s.model.cabinets[c.id];
  const id = now && drawingSheetOf(s.model, now);
  if (!id) return;
  s.toast(
    had
      ? `Výkres ${c.mark} už na listu je.`
      : `Výkres ${c.mark}: pohled, řez, půdorys a legenda jsou na listu.`,
  );
  openSheet(s, id);
}

export function DrawingPage({ x }: { x: MenuCtx }) {
  const { s, c } = x;
  return (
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
      <Tile
        testid="cm-dims-chains"
        name="Kóty po dílcích"
        pic="kotaRet"
        title="Pohledy výkresu ukážou řetěz dílců a čel, ne jen hlavní kóty"
        on={chained(s.model, c)}
        run={() => chains(x)}
      />
      <Tile
        testid="cm-sheet"
        name="Výkres na list"
        pic="vykres"
        title="Pohled, řez, půdorys a legenda tohoto kusu na jednom listu"
        run={() => toSheet(x)}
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
