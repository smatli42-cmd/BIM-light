// Vlastní kóty editoru sestavy (nástroj Kóta, připomínka uživatele k A5d 3): přichycení kliknutého bodu k hraně
// kusu / dílu, kresba uložených kót (assembly.dims) a rozdělané kóty, čísla jako tlačítka nad plochou. Klik na
// číslo kótu vybere (Delete smaže), druhý klik ho otevře k přepsání – Enter posune konec dílu (assembly.setDimValue).
// Hodnoty a posun počítá jádro (assemblyDims, assemblyDimMove).
import {
  assemblyDims,
  dimEnds,
  dimHorizontal,
  type AssemblyDimShown,
  type AssemblyDimView,
  type FurnitureAssembly,
  type Vec2,
} from '@bim-light/core';
import { useState } from 'preact/hooks';
import { asmDimPoints, dimOffset, pickAsmDim, pickedAsmDim } from '../../session/assembly-dim-tool.ts';
import type { PlaneDragStep } from '../../interaction/plane-drag.ts';
import { assemblyPick } from '../../session/assembly-editor.ts';
import type { Session } from '../../session/session.ts';
import { DimH, dimNum, DimV } from '../cabinet-panel/draw.tsx';
import type { Place } from '../cabinet-panel/elevation-pic.tsx';
import type { AssemblyViewKind } from './assembly-pics.tsx';
import { selectOnOpen } from '../kit/select-on-open.ts';
import { typedNumber } from '../kit/typed-number.ts';

/** Pohled, ve kterém jde kótovat (řez ne). */
export const dimView = (kind: AssemblyViewKind): AssemblyDimView | null =>
  kind === 'plan' || kind === 'front' ? kind : null;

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

/** Kresba vlastních kót a rozdělané kóty: body, živý náhled za myší a značka přichycení. */
export function UserDimLines(p: {
  s: Session;
  a: FurnitureAssembly;
  kind: AssemblyViewKind;
  at: Place;
  hover: PlaneDragStep | null;
}) {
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
      <DimPreview pts={pts} hover={p.hover} at={p.at} />
    </g>
  );
}

/** Živý náhled: kóta k myši po prvním bodu, kótovací čára s odsazením po druhém; značka přichycení. */
function DimPreview(p: { pts: readonly Vec2[]; hover: PlaneDragStep | null; at: Place }) {
  const h = p.hover;
  if (!h) return null;
  const X = (x: number) => p.at.x + x * p.at.k;
  const Y = (y: number) => p.at.y - y * p.at.k;
  // Od prvního bodu jde kóta ke kurzoru i s číslem (pokyn uživatele 2026-12-31).
  const pts = p.pts.length === 1 ? [...p.pts, h.at] : p.pts;
  const [a, b] = pts;
  const two = a && b && { horizontal: dimHorizontal(pts), points: pts, offset: dimOffset(pts, h.at) };
  const l = two && line(two, p.at);
  const D = l?.h ? DimH : DimV;
  return (
    <g data-testid="asm-udim-preview">
      {l && <D a={l.a} b={l.b} at={l.at} from={l.from} c="d-dt d-tdim" />}
      {l && a && b && (
        <text x={l.tx} y={l.ty} class="d-tdt" data-testid="asm-udim-live">
          {dimNum(Math.round(Math.abs(two.horizontal ? b.x - a.x : b.y - a.y)))}
        </text>
      )}
      {h.label && (
        <>
          <rect
            x={X(h.at.x) - 5}
            y={Y(h.at.y) - 5}
            width={10}
            height={10}
            class="d-snap"
            data-testid="asm-udim-snap"
          />
          <text x={X(h.at.x) + 9} y={Y(h.at.y) + 20} class="d-snapt">
            {h.label}
          </text>
        </>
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
    const value = typedNumber(text);
    if (!Number.isFinite(value)) return;
    // Hýbe se vybraný společný díl, vede-li k němu kóta (Revit); jinak díl na druhém bodě kóty.
    const move = assemblyPick(p.a.id);
    const params = { assemblyId: p.a.id, dimId: id, value, ...(move && { move }) };
    if (p.s.run('assembly.setDimValue', params).ok) setEdit(null);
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
                ref={selectOnOpen}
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
                {dimNum(d.value)}
              </button>
            )}
          </div>
        );
      })}
    </>
  );
}
