// Vlastní kóty editoru sestavy (nástroj Kóta, připomínka uživatele k A5d 3): přichycení kliknutého bodu k hraně
// kusu / dílu, kresba uložených kót (assembly.dims) a rozdělané kóty, čísla jako tlačítka nad plochou. Klik na
// číslo kótu vybere (Delete smaže), druhý klik ho otevře k přepsání – Enter posune konec dílu (assembly.setDimValue).
// Hodnoty a posun počítá jádro (assemblyDims, assemblyDimMove).
import {
  assemblyDims,
  dimEnds,
  type AssemblyDimShown,
  type AssemblyDimView,
  type AssemblyView,
  type FurnitureAssembly,
  type Vec2,
} from '@bim-light/core';
import { useState } from 'preact/hooks';
import { asmDimPoints, pickAsmDim, pickedAsmDim } from '../../session/assembly-dim-tool.ts';
import type { Session } from '../../session/session.ts';
import { DimH, DimV } from '../cabinet-panel/draw.tsx';
import type { Place } from '../cabinet-panel/elevation-pic.tsx';
import { flat, type AssemblyViewKind } from './assembly-pics.tsx';

/** Vzdálenost přichycení k hraně v bodech plochy. */
const SNAP_PX = 10;

/** Pohled, ve kterém jde kótovat (řez ne). */
export const dimView = (kind: AssemblyViewKind): AssemblyDimView | null =>
  kind === 'plan' || kind === 'front' ? kind : null;

/** Nejbližší hodnota ze seznamu do `tol`, jinak bod sám. */
function nearest(v: number, list: readonly number[], tol: number): number {
  let best = v;
  let d = tol;
  for (const x of list)
    if (Math.abs(x - v) <= d) {
      d = Math.abs(x - v);
      best = x;
    }
  return best;
}

/** Bod nástroje Kóta přichycený k hranám kusů a dílů (každá souřadnice zvlášť – roh i hrana). */
export function snapDimPoint(v: AssemblyView, kind: AssemblyViewKind, w: Vec2, at: Place): Vec2 {
  const rs = v.pieces.map((q) => flat(q.box, kind));
  const tol = SNAP_PX / at.k;
  return {
    x: nearest(
      w.x,
      rs.flatMap((r) => [r.x0, r.x1]),
      tol,
    ),
    y: nearest(
      w.y,
      rs.flatMap((r) => [r.z0, r.z1]),
      tol,
    ),
  };
}

/** Kótovací čára v bodech plochy: konce a místo čísla. */
function line(d: { horizontal: boolean; points: readonly Vec2[]; offset: number }, at: Place) {
  const [p, q] = dimEnds(d.points);
  const X = (x: number) => at.x + x * at.k;
  const Y = (y: number) => at.y - y * at.k;
  if (d.horizontal) {
    const y = Y(p.y + d.offset);
    return { h: true, a: X(p.x), b: X(q.x), at: y, from: Y(p.y), tx: (X(p.x) + X(q.x)) / 2, ty: y - 9 };
  }
  const x = X(p.x + d.offset);
  return { h: false, a: Y(p.y), b: Y(q.y), at: x, from: X(p.x), tx: x - 14, ty: (Y(p.y) + Y(q.y)) / 2 };
}

const shownDims = (s: Session, a: FurnitureAssembly, kind: AssemblyViewKind): AssemblyDimShown[] => {
  const view = dimView(kind);
  return view ? assemblyDims(s.model, a, view) : [];
};

/** Kresba vlastních kót a rozdělané kóty (body a spojnice). */
export function UserDimLines(p: { s: Session; a: FurnitureAssembly; kind: AssemblyViewKind; at: Place }) {
  const view = dimView(p.kind);
  const pts = view ? asmDimPoints(p.a.id, view) : [];
  const sel = pickedAsmDim(p.s, p.a.id);
  const X = (x: number) => p.at.x + x * p.at.k;
  const Y = (y: number) => p.at.y - y * p.at.k;
  return (
    <g data-testid="asm-udims">
      {shownDims(p.s, p.a, p.kind).map((d) => {
        const l = line(d, p.at);
        const c = d.id === sel ? 'd-dt d-selp' : 'd-dt';
        const D = l.h ? DimH : DimV;
        return <D key={d.id} a={l.a} b={l.b} at={l.at} from={l.from} c={c} />;
      })}
      {pts.map((q) => (
        <circle key={`${q.x},${q.y}`} cx={X(q.x)} cy={Y(q.y)} r={4} class="d-snap" />
      ))}
      {pts.length === 2 && pts[0] && pts[1] && (
        <line x1={X(pts[0].x)} y1={Y(pts[0].y)} x2={X(pts[1].x)} y2={Y(pts[1].y)} class="d-tdim" />
      )}
    </g>
  );
}

interface ValuesProps {
  readonly s: Session;
  readonly a: FurnitureAssembly;
  readonly kind: AssemblyViewKind;
  readonly at: Place;
  readonly scale: number;
}

/** Čísla vlastních kót: klik vybere, klik na vybranou otevře pole; Enter posune díl. */
export function UserDimValues(p: ValuesProps) {
  const [edit, setEdit] = useState<string | null>(null);
  const sel = pickedAsmDim(p.s, p.a.id);
  const write = (id: string, text: string) => {
    const value = Number(text.replace(',', '.'));
    if (p.s.run('assembly.setDimValue', { assemblyId: p.a.id, dimId: id, value }).ok) setEdit(null);
  };
  return (
    <>
      {shownDims(p.s, p.a, p.kind).map((d) => {
        const l = line(d, p.at);
        const style = { left: `${l.tx * p.scale}px`, top: `${l.ty * p.scale}px` };
        return (
          <div key={d.id} class="asm-tdim" style={style} onPointerDown={(e) => e.stopPropagation()}>
            {edit === d.id ? (
              <input
                class="asm-tdim-in"
                data-testid={`asm-udim-in-${d.id}`}
                defaultValue={String(d.value)}
                ref={(el) => el?.focus()}
                onKeyDown={(e) => {
                  e.stopPropagation();
                  if (e.key === 'Enter') write(d.id, e.currentTarget.value);
                  if (e.key === 'Escape') setEdit(null);
                }}
                onBlur={() => setEdit(null)}
              />
            ) : (
              <button
                type="button"
                class={d.id === sel ? 'is-sel' : undefined}
                data-testid={`asm-udim-${d.id}`}
                onClick={() => (d.id === sel ? setEdit(d.id) : pickAsmDim(p.s, p.a.id, d.id))}
              >
                {d.value}
              </button>
            )}
          </div>
        );
      })}
    </>
  );
}
