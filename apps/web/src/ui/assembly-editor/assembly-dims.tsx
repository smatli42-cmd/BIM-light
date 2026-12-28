// Kóty a štítky velkého pohledu editoru sestavy podle schválené makety A5d (draw.js): v čele řetěz šířek dolní
// řady pod podlahou a celková délka (horní řada má svou nahoře, když se liší), vlevo řetěz výšek všech hran kusů a dílů a celková výška; v půdorysu řetěz
// šířek a celek pod kresbou, vpravo hloubky řad. Nad kusy v čele štítky s označením (vybraný modře).
import type { AssemblyPiece, AssemblyView } from '@bim-light/core';
import { DimH, dimNum, DimV } from '../cabinet-panel/draw.tsx';
import type { Place } from '../cabinet-panel/elevation-pic.tsx';
import { PLAN_CUT } from './assembly-pics.tsx';

const r = Math.round;
/** Číslo kóty s mezerou po tisících jako v maketě („2 418“). */
export const num = dimNum;

/** Kusy dolní řady (nejnižší spodek kusu, u soklu na nožkách podlaha – ne dno korpusu) zleva doprava. */
export function lowerRow(v: AssemblyView): AssemblyPiece[] {
  const members = v.pieces.filter((q) => !q.shared);
  const z = Math.min(...members.map((q) => q.z));
  return members.filter((q) => q.z < z + 1 && q.along).sort((a, b) => a.box.x0 - b.box.x0);
}

/** Konce horní řady, když se její délka liší od spodní (ZN2812-3); null = platí celek dole. */
export function upperSpan(v: AssemblyView): readonly [number, number] | null {
  const low = new Set(lowerRow(v).map((q) => q.id));
  const top = Math.max(...lowerRow(v).map((q) => q.box.z1));
  const up = v.pieces.filter((q) => !q.shared && q.along && !low.has(q.id) && q.box.z0 > top - 1);
  if (up.length < 2) return null;
  const [a, b] = [Math.min(...up.map((q) => r(q.box.x0))), Math.max(...up.map((q) => r(q.box.x1)))];
  const all = widthPts(v);
  return a === all[0] && b === all.at(-1) ? null : [a, b];
}

/** Svislá kóta s číslem otočeným podél čáry, jak ji kreslí maketa A5d (a výkresy). */
function DimVR(p: { a: number; b: number; at: number; from?: number; text: string; right?: boolean }) {
  const y = (p.a + p.b) / 2;
  const x = p.right ? p.at + 13 : p.at - 5;
  return (
    <>
      <DimV a={p.a} b={p.b} at={p.at} {...(p.from !== undefined ? { from: p.from } : {})} c="d-dt" />
      <text
        x={x}
        y={y}
        class="d-dt d-dt"
        font-size={11.5}
        text-anchor="middle"
        transform={`rotate(-90 ${x} ${y})`}
      >
        {p.text}
      </text>
    </>
  );
}

/** Společné díly na podlaze přesahující řadu kusů (krycí bok) – patří do řetězu šířek i celku (maketa 2 418).
 *  Díl uvnitř řady (sokl, i zkrácený tahem) řetěz nedělí; jeho odsazení ukazuje kóta tahu. */
function onFloor(v: AssemblyView, row: readonly AssemblyPiece[]): AssemblyPiece[] {
  const z = Math.min(...v.pieces.map((q) => q.box.z0));
  const x0 = Math.min(...row.map((q) => q.box.x0));
  const x1 = Math.max(...row.map((q) => q.box.x1));
  return v.pieces.filter((q) => q.shared && q.box.z0 < z + 1 && (q.box.x0 < x0 - 1 || q.box.x1 > x1 + 1));
}

/** Body řetězu šířek: řada po ose, díly na podlaze za jejím koncem a kolmá řada linky do L (jen kam přesahuje). */
export function widthPts(v: AssemblyView): number[] {
  const row = lowerRow(v);
  const x0 = Math.min(...row.map((q) => q.box.x0));
  const x1 = Math.max(...row.map((q) => q.box.x1));
  const arms = v.pieces.filter((q) => !q.shared && !q.along && row.some((o) => Math.abs(o.z - q.z) < 1));
  const beyond = arms.flatMap((q) => [r(q.box.x0), r(q.box.x1)]).filter((x) => x < x0 - 1 || x > x1 + 1);
  const all = [...xs(row), ...beyond];
  const covers = onFloor(v, row).filter(
    (q) => q.box.x0 < Math.min(...all) - 1 || q.box.x1 > Math.max(...all) + 1,
  );
  return [...new Set([...all, ...xs(covers)])].sort((a, b) => a - b);
}

/** Řetěz kót po x: hranice kusů řady a celek (body mm po ose). */
function xs(list: readonly AssemblyPiece[]): number[] {
  return [...new Set(list.flatMap((q) => [r(q.box.x0), r(q.box.x1)]))].sort((a, b) => a - b);
}

function Chain(p: {
  at: Place;
  pts: readonly number[];
  y: number;
  from: number;
  total: boolean;
  pre: string;
}) {
  const { at, pts } = p;
  const X = (x: number) => at.x + x * at.k;
  const first = pts[0];
  const last = pts[pts.length - 1];
  if (first === undefined || last === undefined) return null;
  return (
    <>
      {pts.slice(1).map((x, i) => {
        const a = pts[i] as number;
        return (
          <DimH key={`${p.pre}${x}`} a={X(a)} b={X(x)} at={p.y} from={p.from} text={num(x - a)} c="d-dt" />
        );
      })}
      {p.total && pts.length > 2 && (
        <DimH a={X(first)} b={X(last)} at={p.y + 24} text={num(last - first)} c="d-dt" />
      )}
    </>
  );
}

/** Kóty čela: šířky dolní řady pod podlahou, výšky vlevo. */
export function FrontDims({ v, at }: { v: AssemblyView; at: Place }) {
  const b = v.box;
  if (!b) return null;
  const Z = (z: number) => at.y - z * at.k;
  const floor = Z(b.z0);
  const zs = [...new Set(v.pieces.flatMap((q) => [r(q.box.z0), r(q.box.z1)]))].sort((a, c) => a - c);
  const left = at.x + b.x0 * at.k;
  const up = upperSpan(v);
  return (
    <>
      <Chain at={at} pts={widthPts(v)} y={floor + 20} from={floor + 2} total pre="f" />
      {up && (
        <DimH
          a={at.x + up[0] * at.k}
          b={at.x + up[1] * at.k}
          at={Z(b.z1) - 40}
          text={num(up[1] - up[0])}
          c="d-dt"
        />
      )}
      {zs.slice(1).map((z, i) => {
        const a = zs[i] as number;
        return <DimVR key={`z${z}`} a={Z(z)} b={Z(a)} at={left - 22} from={left - 2} text={num(z - a)} />;
      })}
      {zs.length > 2 && (
        <DimVR
          a={Z(zs[zs.length - 1] as number)}
          b={Z(zs[0] as number)}
          at={left - 60}
          text={num(r(b.z1 - b.z0))}
        />
      )}
    </>
  );
}

/** Kóty půdorysu: šířky dolní řady a celek pod kresbou, hloubky řad vpravo. */
export function PlanDims({ v, at }: { v: AssemblyView; at: Place }) {
  const b = v.box;
  if (!b) return null;
  const Y = (y: number) => at.y - y * at.k;
  const right = at.x + b.x1 * at.k;
  const low = lowerRow(v);
  const up = v.pieces.filter((q) => !q.shared && q.box.z0 >= PLAN_CUT);
  const depth = (list: readonly AssemblyPiece[]) =>
    list.length ? [Math.min(...list.map((q) => q.box.y0)), Math.max(...list.map((q) => q.box.y1))] : null;
  const rows = [depth(up), depth(low)].filter((d): d is number[] => !!d);
  return (
    <>
      <Chain at={at} pts={widthPts(v)} y={Y(b.y0) + 20} from={Y(b.y0) + 2} total pre="p" />
      {rows.map(([y0, y1], i) => (
        <DimVR
          right
          key={`d${i}`}
          a={Y(y1 as number)}
          b={Y(y0 as number)}
          at={right + 28 + i * 26}
          from={right + 2}
          text={num(r((y1 as number) - (y0 as number)))}
        />
      ))}
    </>
  );
}

/** Šířka štítku označení: 42 bodů, delší označení (A104.12) ho roztáhne. */
const tagWidth = (mark: string) => Math.max(42, mark.length * 7 + 8);

/** Štítky označení nad kusy čela (vysoké 16 bodů, vybraný modrý). */
export function FrontTags({ v, at, sel }: { v: AssemblyView; at: Place; sel: readonly string[] }) {
  return (
    <>
      {v.pieces
        .filter((q) => !q.shared && q.along)
        .map((q) => {
          const x = at.x + ((q.box.x0 + q.box.x1) / 2) * at.k;
          const top = at.y - q.box.z1 * at.k;
          const y = top - 22;
          const on = sel.includes(q.id);
          const w = tagWidth(q.mark);
          return (
            <g key={q.id} class="asm-tag" data-piece={q.id}>
              <rect x={x - w / 2} y={y} width={w} height={16} rx={4} class={on ? 'd-tagb on' : 'd-tagb'} />
              <text x={x} y={y + 12} text-anchor="middle" class={on ? 'd-tagt on' : 'd-tagt'}>
                {q.mark}
              </text>
            </g>
          );
        })}
    </>
  );
}
