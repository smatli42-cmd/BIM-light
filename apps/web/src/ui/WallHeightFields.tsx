// Výška vybraných stěn (plán stěn Z3, základ 12): spodek = podlaží + odsazení, vršek = úroveň podlaží
// (seznam s názvy podlaží, uloženo jako podlaží + N) + odsazení, pevná výška („nespojeno“), vršek k desce nad stěnou (desky D4, Revit Attach Top), nebo ke
// střeše (S3). Volba Vršek je jedna: jiná volba u stěny připojené ke střeše ji odpojí (hlášení uživatele
// 2026-11-28). Zápis jedním příkazem wall.setHeight, wall.attachTop, wall.detachTop nebo wall.attachRoof.
import {
  resolveHeight,
  roofAboveWall,
  wallTopChoices,
  type HeightBinding,
  type HeightTop,
  type Wall,
  type WallTopChoice,
} from '@bim-light/core';
import { WallTopSelect } from './WallTopSelect.tsx';
import { oneStep } from '../session/history.ts';
import type { Session } from '../session/session.ts';
import { NumberInput } from './NumberInput.tsx';
import { common } from './kit/mixed.tsx';

type Input = Omit<HeightBinding, 'baseStoreyId'>;

function Num(props: {
  label: string;
  testid: string;
  value: number | undefined;
  onSet: (v: number) => void;
}) {
  return (
    <label>
      {props.label}
      <NumberInput testid={props.testid} value={props.value} onSet={props.onSet} />
    </label>
  );
}

const topValue = (top: HeightTop, roof: boolean) =>
  roof ? 'roof' : top.kind === 'storey' ? `storey:${top.storeys}` : top.kind;

function slabName(s: Session, top: HeightTop): string {
  if (top.kind !== 'slab') return '';
  const slab = s.model.elements[top.slabId];
  return slab ? ` – deska ${s.model.slabTypes[slab.typeId]?.name ?? ''}` : '';
}

/** Odsazení vršku: stěna s pevnou výškou se naváže stejně jako první, jinak zůstane na svém podlaží nebo desce. */
const withOffset = (own: HeightTop, first: HeightTop, offset: number): HeightTop =>
  own.kind === 'height' ? (first.kind === 'height' ? own : { ...first, offset }) : { ...own, offset };

/** Volba Vršku: Ke střeše / K desce připojí, jinak výška (u stěny u střechy zároveň odpojí). */
function pickTop(s: Session, walls: Wall[], c: WallTopChoice, set: (next: Input) => void) {
  const first = walls[0] as Wall;
  const wallIds = walls.map((w) => w.id);
  // Ke střeše jde vždy, když je nad stěnou střecha – i po odpojení (připomínka 2026-11-29).
  if (c.kind === 'roof') {
    const under = walls.filter((w) => w.roofAttach || roofAboveWall(s.model, w)).map((w) => w.id);
    return void s.run('wall.attachRoof', { wallIds: under });
  }
  const roof = walls.some((w) => !!w.roofAttach);
  if (c.kind === 'slab') return void s.run('wall.attachTop', { wallIds, ...(roof && { detachRoof: true }) });
  const r = resolveHeight(s.model, first.height);
  const value = { kind: 'height', value: r.top - r.bottom } as const;
  const storey = { kind: 'storey', storeys: c.kind === 'storey' ? c.storeys : 1, offset: 0 } as const;
  set({ baseOffset: first.height.baseOffset, top: c.kind === 'height' ? value : storey });
}

/** Odpojit vršek od desky (Revit Detach Top) – jen u stěn, které k desce připojené jsou. */
function DetachTop({ s, walls }: { s: Session; walls: Wall[] }) {
  const wallIds = walls.filter((w) => w.height.top.kind === 'slab').map((w) => w.id);
  if (!wallIds.length) return null;
  return (
    <button
      type="button"
      data-testid="wall-detach-top"
      title="Výška zůstane, vršek se dál řídí podlažím"
      onClick={() => s.run('wall.detachTop', { wallIds })}
    >
      Odpojit vršek od desky
    </button>
  );
}

export function WallHeightFields({ s, walls }: { s: Session; walls: Wall[] }) {
  const first = walls[0];
  if (!first) return null;
  const h = first.height;
  const wallIds = walls.map((w) => w.id);
  const set = (next: Input, detachRoof = false) =>
    s.run('wall.setHeight', { wallIds, height: next, ...(detachRoof && { detachRoof }) });
  // Jedno číslo se změní všem, ostatní části výšky zůstanou každé stěně její (Revit, Archicad).
  const setEach = (next: (own: HeightBinding) => Input) =>
    oneStep(s, 'Výška stěn', () => {
      for (const w of walls) s.run('wall.setHeight', { wallIds: [w.id], height: next(w.height) });
    });
  const r = resolveHeight(s.model, h);
  const top = h.top;
  const roof = walls.some((w) => !!w.roofAttach);
  const pick = (c: WallTopChoice) => pickTop(s, walls, c, (next) => set(next, roof));
  return (
    <div class="height-fields" data-testid="wall-height">
      <Num
        label="Spodek: odsazení od podlaží (mm)"
        testid="h-base-offset"
        value={common(walls, (w) => w.height.baseOffset)}
        onSet={(v) => setEach((own) => ({ baseOffset: v, top: own.top }))}
      />
      <WallTopSelect
        choices={wallTopChoices(s.model, h, walls)}
        value={common(walls, (w) => topValue(w.height.top, !!w.roofAttach))}
        testid="h-top-kind"
        onPick={pick}
      />
      {top.kind === 'height' ? (
        <Num
          label="Výška (mm)"
          testid="h-top-value"
          value={common(walls, ({ height: { top: t } }) => (t.kind === 'height' ? t.value : undefined))}
          onSet={(v) => setEach((own) => ({ baseOffset: own.baseOffset, top: { kind: 'height', value: v } }))}
        />
      ) : (
        <Num
          label={top.kind === 'slab' ? 'Vršek: odsazení od spodního líce desky (mm)' : 'Vršek: odsazení (mm)'}
          testid="h-top-offset"
          value={common(walls, ({ height: { top: t } }) => (t.kind === 'height' ? undefined : t.offset))}
          onSet={(v) => setEach((own) => ({ baseOffset: own.baseOffset, top: withOffset(own.top, top, v) }))}
        />
      )}
      <DetachTop s={s} walls={walls} />
      <p class="muted" data-testid="h-result">
        Výška {Math.round(r.top - r.bottom)} mm (spodek {Math.round(r.bottom)}, vršek {Math.round(r.top)} nad
        ±0){slabName(s, top)}
        {walls.length > 1 ? ' – podle první vybrané' : ''}
      </p>
    </div>
  );
}
