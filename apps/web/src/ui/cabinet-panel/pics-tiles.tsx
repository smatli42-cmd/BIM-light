// Obrázky na dlaždicích voleb (schválená maketa var. A): sokl = svislý řez spodním předním rohem, pant =
// půdorys rohu, čelo, styl a úchytka = pohled zepředu, spoj vlysů = detail rohu. Tloušťky desek, výška soklu
// a vlysy jsou z nastavené skříně; modré je jen to, čím se volby liší.
import type {
  Cabinet,
  CabinetHandleKind,
  DoorHinge,
  DoorOverlay,
  FrameFrontSpec,
  FrontJoint,
  FrontStyleSpec,
} from '@bim-light/core';
import { DimH, DimV, Floor, L, Pic, R, type Px } from './draw.tsx';
import { Face, Swing, TileHandle } from './face-pic.tsx';

/** Šířka dlaždice v bodech (12 = 1 rem). */
const W = 76;
/** Šířka dlaždice, když jsou v řadě dvě. */
const W2 = 116;
const SOLID: FrontStyleSpec = { kind: 'solid' };

export type PlinthKind = 'none' | 'recessed' | 'flush' | 'legs';

/** Sokl: svislý řez, čelo vlevo; `on` = vybraná volba ukáže kótu výšky. */
export function PlinthPic({ c, kind, on }: { c: Cabinet; kind: PlinthKind; on: boolean }) {
  const [h, k, x0, y0] = [66, 0.36, 16, 58];
  const t = c.roles.carcass.thickness;
  const td = c.roles.door.thickness;
  const tp = c.roles.plinth.thickness;
  // Malý i vysoký sokl se v detailu drží čitelné výšky.
  const p = kind === 'none' ? 0 : Math.min(Math.max(c.corpus?.plinth || 80, 40), 120);
  // Korpus pokračuje za pravý okraj výřezu.
  const [e, top] = [320, 190];
  const part = (x: number, z1: number, w: number, dz: number, cls: string) => (
    <R x={x0 + x * k} y={y0 - z1 * k} w={w * k} h={dz * k} c={cls} />
  );
  return (
    <Pic w={W2} h={h}>
      {part(td, top, e, top, 'd-bok')}
      {part(td, p + t, e, t, 'd-cut')}
      {part(0, top, td, top - p, 'd-cut2')}
      {kind === 'recessed' && part(td, p, tp, p, 'd-hl')}
      {kind === 'flush' && part(0, p, tp, p, 'd-hl')}
      {kind === 'legs' && part(td + 90, p, 40, p, 'd-cut2')}
      {kind === 'legs' && part(50, p, tp, p, 'd-hl')}
      {kind === 'none' && <L x1={x0 + td * k} y1={y0} x2={x0 + e * k} y2={y0} c="d-hll" />}
      <Floor w={W2} y={y0} />
      {p > 0 && on && <DimV a={y0 - p * k} b={y0} at={9} c="d-P" />}
    </Pic>
  );
}

/** Pant: půdorys rohu skříně, čelo dole. Naložený přes celý bok, polonaložený přes půl, vložený mezi boky. */
export function HingePic({ c, kind }: { c: Cabinet; kind: DoorOverlay }) {
  const [h, k, x0, y0] = [60, 0.62, 22, 46];
  const s = c.roles.carcass.thickness;
  const t = c.roles.door.thickness;
  const part = (a: number, b: number, y: number, d: number, cls: string) => (
    <R x={x0 + a * k} y={y0 - y * k} w={(b - a) * k} h={d * k} c={cls} />
  );
  return (
    <Pic w={W} h={h}>
      {part(0, s, 90, kind === 'inset' ? 90 : 90 - t, 'd-cut')}
      {kind === 'full' && part(0, 110, t, t, 'd-hl')}
      {kind === 'half' && part(-60, s / 2 - 1.5, t, t, 'd-cut2')}
      {kind === 'half' && part(s / 2 + 1.5, 110, t, t, 'd-hl')}
      {kind === 'inset' && part(s + 4, 110, t, t, 'd-hl')}
    </Pic>
  );
}

export type FrontKind = 'none' | 'left' | 'right' | 'doors' | 'drawers' | 'filler';

function Doors({ r, k, sides }: { r: Px; k: number; sides: readonly DoorHinge[] }) {
  const gap = 1.6;
  const w = (r.w - gap * (sides.length - 1)) / sides.length;
  return (
    <>
      {sides.map((hinge, i) => {
        const d = { ...r, x: r.x + i * (w + gap), w };
        return (
          <g key={hinge}>
            <Face r={d} style={SOLID} k={k} />
            <Swing r={d} hinge={hinge} />
            <TileHandle r={d} kind="bar" k={k} hinge={hinge} />
          </g>
        );
      })}
    </>
  );
}

/** Druh čela přihrádky: otevřená s policemi, dvířka, pár dvířek, zásuvky, pevná výplň. */
export function FrontKindPic({ kind }: { kind: FrontKind }) {
  const r: Px = { x: 14, y: 5, w: 48, h: 48 };
  const k = 0.1;
  const gap = 1.6;
  const dh = (r.h - 2 * gap) / 3;
  return (
    <Pic w={W} h={58}>
      <R x={13} y={4} w={50} h={50} c="d-out" />
      {kind === 'none' && (
        <>
          <R x={13} y={4} w={3} h={50} c="d-bd" />
          <R x={60} y={4} w={3} h={50} c="d-bd" />
          <R x={16} y={20} w={44} h={2.6} c="d-bd" />
          <R x={16} y={36} w={44} h={2.6} c="d-bd" />
        </>
      )}
      {(kind === 'left' || kind === 'right') && <Doors r={r} k={k} sides={[kind]} />}
      {kind === 'doors' && <Doors r={r} k={k} sides={['left', 'right']} />}
      {kind === 'filler' && <Face r={r} style={SOLID} k={k} />}
      {kind === 'drawers' &&
        [0, 1, 2].map((i) => {
          const d = { ...r, y: r.y + i * (dh + gap), h: dh };
          return (
            <g key={i}>
              <Face r={d} style={SOLID} k={k} />
              <TileHandle r={d} kind="bar" k={k} drawer />
            </g>
          );
        })}
    </Pic>
  );
}

/** Styl čela: dvířka s vlysy, spojem a výplní podle stylu. */
export const StylePic = ({ spec }: { spec: FrontStyleSpec }) => (
  <Pic w={W} h={74}>
    <Face r={{ x: 16, y: 4, w: 44, h: 66 }} style={spec} k={0.13} />
  </Pic>
);

/** Úchytka: horní roh dvířek, úchytka modře (tlačný otvírač = místo, kam se zatlačí). */
export function HandlePic({ kind }: { kind: CabinetHandleKind | 'none' }) {
  const r: Px = { x: 10, y: 8, w: 64, h: 80 };
  return (
    <Pic w={W} h={50}>
      <Face r={r} style={SOLID} k={0.25} />
      {kind === 'push' && (
        <>
          <circle cx={56} cy={26} r={8} class="d-mal" />
          <circle cx={56} cy={26} r={3.5} class="d-hlf" />
        </>
      )}
      {kind !== 'none' && (
        <TileHandle r={kind === 'edge' ? r : { ...r, w: 56 }} kind={kind} k={0.25} hinge="left" c="d-hlf" />
      )}
    </Pic>
  );
}

/** Spoj vlysů v rohu rámu: pokos, nebo tupý na čep (čep čárkovaně). */
export const JointPic = ({ joint }: { joint: FrontJoint }) => (
  <Pic w={W} h={50}>
    {joint === 'miter' ? (
      <>
        <path class="d-cut2" d="M8 8H90V26H26Z" />
        <path class="d-cut2" d="M8 8L26 26V80H8Z" />
        <L x1={8} y1={8} x2={26} y2={26} c="d-hll" />
      </>
    ) : (
      <>
        <R x={26} y={8} w={70} h={18} c="d-cut2" />
        <R x={8} y={8} w={18} h={80} c="d-cut2" />
        <L x1={26} y1={8} x2={26} y2={26} c="d-hll" />
        <path class="d-hid2" d="M26 12H16V22H26" />
      </>
    )}
  </Pic>
);

/** Dvířka s kótami svislých a vodorovných vlysů (Upravit styl). */
export function StilesPic({ spec, w, h }: { spec: FrameFrontSpec; w: number; h: number }) {
  const y = 8;
  const dh = h - 34;
  const dw = Math.round(dh * 0.78);
  const x = (w - dw) / 2;
  // Vzorová dvířka široká 450 mm.
  const k = dw / 450;
  const a = Math.min(Math.max(spec.stile * k, 3), dw * 0.3);
  const b = Math.min(Math.max(spec.rail * k, 3), dh * 0.3);
  return (
    <Pic w={w} h={h} label="Dvířka s kótami vlysů">
      <Face r={{ x, y, w: dw, h: dh }} style={spec} k={k} />
      <DimH a={x} b={x + a} at={y + dh + 10} from={y + dh} text={spec.stile} c="d-S" />
      <DimV a={y} b={y + b} at={x - 10} from={x} text={spec.rail} c="d-R" />
    </Pic>
  );
}
