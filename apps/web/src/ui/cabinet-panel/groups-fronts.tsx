// Skupiny panelu skříně: Čela (druh čela vybrané přihrádky, zásuvky, pant) a Dolištování (lišty kolem
// skříně a Dotáhnout) podle schválené makety var. A. Vše volá příkazy jádra.
import {
  DOOR_OVERLAYS,
  MAX_DRAWERS,
  drawerCount,
  type CabinetSpace,
  type DoorOverlay,
} from '@bim-light/core';
import { fitFillers } from '../cabinet/CabinetFillers.tsx';
import { Button } from '../kit/Button.tsx';
import { Cap, Num, Step, Sub, Tiles } from './fields.tsx';
import { ElevationPic, FillersPic } from './pics-cabinet.tsx';
import { FrontKindPic, HingePic, type FrontKind } from './pics-tiles.tsx';
import { leavesOf } from './summary.ts';
import { SlidingDoors } from './sliding.tsx';
import type { PanelCtx } from './CabinetPanel.tsx';

const KINDS: readonly (readonly [FrontKind, string])[] = [
  ['none', 'Otevřená'],
  ['left', 'Pant vlevo'],
  ['right', 'Pant vpravo'],
  ['doors', 'Pár dvířek'],
  ['drawers', 'Zásuvky'],
  ['filler', 'Pevná výplň'],
];

/** Název druhu pantu a vysvětlivka; měkké spojovníky pro úzkou dlaždici. */
const OVERLAYS: Record<DoorOverlay, readonly [string, string]> = {
  full: ['Naložený', 'přes celý bok'],
  half: ['Polo­naložený', 'přes půl boku'],
  inset: ['Vložený', 'mezi boky'],
};

function kindOf(sp: CabinetSpace): FrontKind | null {
  if (sp.front === 'door') return sp.hinge === 'right' ? 'right' : 'left';
  return sp.front === 'integrated' ? null : sp.front;
}

const patchOf = (k: FrontKind) =>
  k === 'left' || k === 'right' ? { front: 'door', hinge: k } : { front: k };

/** Vybraná přihrádka a její změna příkazem cabinet.setSpace. */
export function useLeaf(ctx: PanelCtx) {
  const leaf = leavesOf(ctx.c)[ctx.sel];
  const set = (p: Record<string, unknown>) =>
    leaf && ctx.s.run('cabinet.setSpace', { cabinetId: ctx.c.id, path: leaf.path, ...p });
  return { leaf, set };
}

/** Obrázek skříně s výběrem přihrádky klikem a věta, která je vybraná. */
export function SpacePicker({ ctx, mode }: { ctx: PanelCtx; mode: 'in' | 'front' }) {
  const n = leavesOf(ctx.c).length;
  const [w, h] = ctx.wide ? [ctx.w, 190] : [ctx.w, 168];
  return (
    <>
      <div class="cp-pic">
        <ElevationPic m={ctx.s.model} c={ctx.c} w={w} h={h} mode={mode} sel={ctx.sel} pick={ctx.pick} />
      </div>
      {n > 1 && (
        <Cap>
          Vybraná je <b>přihrádka {ctx.sel + 1}</b> z {n}. Jinou vybereš klikem do obrázku.
        </Cap>
      )}
    </>
  );
}

/** Druh čela vybrané přihrádky a počet zásuvek. */
export function FrontKinds({ ctx }: { ctx: PanelCtx }) {
  const { leaf, set } = useLeaf(ctx);
  if (!leaf) return null;
  const sp = leaf.panel;
  const kinds = KINDS.map(([v, name]) => ({ v, name, pic: <FrontKindPic kind={v} /> }));
  return (
    <>
      <Tiles
        testid="cp-front"
        label="Čelo přihrádky"
        value={kindOf(sp)}
        items={kinds}
        on={(k) => set(patchOf(k))}
      />
      {sp.front === 'drawers' && (
        <Step
          label="Zásuvek nad sebou"
          testid="cp-drawers"
          value={drawerCount(sp)}
          min={1}
          max={MAX_DRAWERS}
          on={(drawers) => set({ drawers })}
        />
      )}
    </>
  );
}

/** Jak dvířka vybrané přihrádky kryjí bok (druh pantu); otevřená přihrádka nic. */
export function Overlays({ ctx }: { ctx: PanelCtx }) {
  const { leaf, set } = useLeaf(ctx);
  if (!leaf || leaf.panel.front === 'none') return null;
  const items = DOOR_OVERLAYS.map((v) => {
    const [name, note] = OVERLAYS[v];
    return { v, name, note, pic: <HingePic c={ctx.c} kind={v} /> };
  });
  return (
    <>
      <Sub note="půdorys rohu">Jak dvířka kryjí bok</Sub>
      <Tiles
        testid="cp-overlay"
        label="Jak dvířka kryjí bok"
        value={leaf.panel.overlay ?? 'full'}
        items={items}
        on={(overlay) => set({ overlay })}
      />
    </>
  );
}

export function Fronts({ ctx }: { ctx: PanelCtx }) {
  if (!useLeaf(ctx).leaf) return null;
  return (
    <>
      <SpacePicker ctx={ctx} mode="front" />
      <FrontKinds ctx={ctx} />
      <Overlays ctx={ctx} />
      <SlidingDoors ctx={ctx} />
    </>
  );
}

const NO_CORPUS = 'Lišty jdou přidat jen skříni s korpusem z parametrů.';

export function Fillers({ ctx }: { ctx: PanelCtx }) {
  const { s, c } = ctx;
  if (!c.corpus) return <Cap>{NO_CORPUS}</Cap>;
  const f = c.corpus.fillers ?? {};
  const w = ctx.wide ? 190 : 132;
  const field = (k: 'left' | 'top' | 'right', label: string) => (
    <div class={`cp-ar-${k}`}>
      <Num
        label={label}
        testid={`cp-filler-${k}`}
        value={f[k] ?? 0}
        on={(v) => s.run('cabinet.setCorpus', { cabinetId: c.id, fillers: { [k]: Math.max(0, v) } })}
      />
    </div>
  );
  return (
    <>
      <div class="cp-around">
        {field('top', 'Nahoře')}
        {field('left', 'Vlevo')}
        <div class="cp-pic bare">
          <FillersPic m={s.model} c={c} w={w} h={Math.round(w * 0.95)} />
        </div>
        {field('right', 'Vpravo')}
      </div>
      <Button testid="cp-fillers-fit" onClick={() => fitFillers(s, c)}>
        Dotáhnout ke stěně a stropu
      </Button>
      <Cap>Lišta zakryje mezeru mezi skříní a stěnou. 0 znamená bez lišty.</Cap>
    </>
  );
}
