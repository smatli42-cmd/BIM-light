// Nastavit čelo (maketa): druh obrázkem, šířka a výška, zásuvky, vzhled a úchytka jen tohoto čela.
import {
  isSlideWing,
  nodeAt,
  type FrontCell,
  type FrontField,
  type GridNode,
  type GridPath,
  type GridSplit,
  type SplitDir,
} from '@bim-light/core';
import { Num } from '../cabinet-panel/fields.tsx';
import { pickedBoard, type MenuCtx } from './ctx.ts';
import type { FnId } from './fn-texts.ts';
import { DrawerFields, oneFront, OwnFront, SplitFront } from './groups/front-fields.tsx';
import { Fixed } from './fixed.tsx';
import { Fns, Grid, GroupTile, Note, Section } from './parts.tsx';
import { clearOf } from './space-size.ts';

const KINDS: readonly FnId[] = [
  ...(['dvL', 'dvP', 'dvPar', 'vyklop', 'sklop'] as const),
  ...(['zasuvky', 'zasNest', 'vypln', 'otevrena', 'integr'] as const),
];
/** Spára mezi čely (mm), pravidlo jádra. */
const GAP = 3;

/** Díl dělení nezávislých čel, který míru ve směru řídí; null = přes celou skříň. */
function partOf(root: GridNode<FrontCell>, path: GridPath, dir: SplitDir): GridPath | null {
  for (let n = path.length; n > 0; n--)
    if ((nodeAt(root, path.slice(0, n - 1)) as GridSplit<FrontCell>).dir === dir) return path.slice(0, n);
  return null;
}

/** Viditelný rozměr čela: nezávislé čelo mění dělení čel, čelo přihrádky její světlost o stejný rozdíl. */
function Size({ x, dir, f, own }: { x: MenuCtx; dir: SplitDir; f: FrontField; own: boolean }) {
  const { s, c } = x;
  const cols = dir === 'cols';
  const label = cols ? 'Šířka' : 'Výška';
  const value = Math.round(cols ? f.rect.x1 - f.rect.x0 : f.rect.z1 - f.rect.z0);
  const clear = own ? null : clearOf(c, f.path, dir);
  const part = own && c.fronts ? partOf(c.fronts, f.path, dir) : (clear?.path ?? null);
  if (!part) return <Fixed label={label} value={value} />;
  const base = { cabinetId: c.id, path: [...part] };
  const set = (v: number) =>
    clear
      ? s.run('cabinet.setSpaceSize', { ...base, size: clear.size + v - value })
      : s.run('cabinet.setFrontSize', { ...base, size: v });
  return (
    <Num
      label={label}
      testid={cols ? 'cm-front-w' : 'cm-front-h'}
      of={`${c.id}/${f.path.join('.')}`}
      value={value}
      on={set}
    />
  );
}

/** Křídlo posuvných dveří: jiný druh čela je sundá, míry a výplň mají na své stránce. */
const SetWing = ({ x }: { x: MenuCtx }) => (
  <>
    <Fns x={x} title="Druh" ids={['posuvne', ...KINDS]} />
    <Note>Jiný druh posuvné dveře sundá. Zásuvky zůstanou za nimi jako vnitřní.</Note>
  </>
);

export function SetFront({ x }: { x: MenuCtx }) {
  const wing = pickedBoard(x.c);
  if (wing && isSlideWing(wing)) return <SetWing x={x} />;
  const one = oneFront(x);
  if (!one) return null;
  const own = one.at.fronts;
  return (
    <>
      <Fns x={x} title="Druh" ids={KINDS} />
      <Section title="Rozměry">
        <div class="cp-row3">
          <Size x={x} dir="cols" f={one.f} own={own} />
          <Size x={x} dir="rows" f={one.f} own={own} />
          <Fixed label="Spára" value={GAP} />
        </div>
      </Section>
      <DrawerFields x={x} />
      <SplitFront x={x} />
      <OwnFront x={x} />
      <Section title="Vzhled jen tohoto čela">
        <Grid>
          <GroupTile x={x} g="vzhled" />
          <GroupTile x={x} g="uchytky" />
        </Grid>
      </Section>
      {!own && <Note>Šířku a výšku čela mění přihrádka za ním.</Note>}
    </>
  );
}
