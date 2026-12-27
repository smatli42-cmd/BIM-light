// Kresby editoru sestavy podle schválené makety A5d (draw.js): čelo, půdorys a řez celé sestavy z dílců kusů
// a společných dílů v soustavě sestavy (jádro assemblyView). Kusy v čele kreslí stejná funkce jako panel skříně
// (ElevationBody), společné díly jsou šedé desky, vybraný kus / díl modře. Vše v mm, převod přes Place.
import type { AssemblyPiece, AssemblyView, AxisBox, Cabinet, Model } from '@bim-light/core';
import type { ComponentChildren } from 'preact';
import { R, Txt } from '../cabinet-panel/draw.tsx';
import { ElevationBody, toPx, type Place } from '../cabinet-panel/elevation-pic.tsx';
import { cabinetElevation, type Rect } from '../cabinet-panel/elevation.ts';

export type AssemblyViewKind = 'front' | 'section' | 'plan';

/** Rovina řezu půdorysu nad podlažím (Rozhodl Code A5d-5: jako výchozí půdorys Archicadu 1 100 mm). */
export const PLAN_CUT = 1100;

/** Obdélník kvádru v rovině pohledu: čelo x–z, půdorys x–y, řez (zadní hrana vlevo) −y–z. */
export function flat(b: AxisBox, kind: AssemblyViewKind): Rect {
  if (kind === 'plan') return { x0: b.x0, x1: b.x1, z0: b.y0, z1: b.y1 };
  if (kind === 'section') return { x0: -b.y1, x1: -b.y0, z0: b.z0, z1: b.z1 };
  return { x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1 };
}

/** Kusy a díly, které pohled ukazuje; řez jen ty, kterými vede (x řezu). */
export function shown(v: AssemblyView, kind: AssemblyViewKind, cutX: number | null): AssemblyPiece[] {
  if (kind !== 'section' || cutX === null) return [...v.pieces];
  return v.pieces.filter((p) => p.box.x0 < cutX && p.box.x1 > cutX);
}

/** Obálka pohledu v rovině kresby. */
export function viewRect(v: AssemblyView, kind: AssemblyViewKind, cutX: number | null): Rect | null {
  const list = shown(v, kind, cutX).map((p) => flat(p.box, kind));
  if (!list.length) return null;
  return {
    x0: Math.min(...list.map((r) => r.x0)),
    x1: Math.max(...list.map((r) => r.x1)),
    z0: Math.min(...list.map((r) => r.z0)),
    z1: Math.max(...list.map((r) => r.z1)),
  };
}

export const sharedCls = (on: boolean, hidden: boolean) =>
  on ? (hidden ? 'd-hl d-hidf' : 'd-hl') : hidden ? 'd-hid' : 'd-bd';

/** Kus zepředu: v rovné řadě kresba skříně (dvířka, zásuvky, úchytky), natočený kus obálkou. */
function FrontPiece(p: { m: Model; c: Cabinet; q: AssemblyPiece; at: Place; full: boolean }) {
  const { q, at } = p;
  // Stůl je otevřený: deska a nohy z dílců, ne plný obdélník (přes ten by nebyly vidět skříňky za ním).
  if (p.c.table)
    return (
      <>
        {[...q.legs, ...q.boards].map((b, i) => (
          <R key={i} {...toPx(at, flat(b, 'front'))} c="d-bd" />
        ))}
      </>
    );
  if (!q.along) return <R {...toPx(at, flat(q.box, 'front'))} c="d-out" />;
  const here = { x: at.x + q.x * at.k, y: at.y - q.z * at.k, k: at.k };
  return <ElevationBody e={cabinetElevation(p.m, p.c)} at={here} mode="front" full={p.full} legs />;
}

/** Společný díl celý za kusy (krycí záda): v čele je pod nimi, vidět jen v mezerách. */
export const isBackdrop = (v: AssemblyView, q: AssemblyPiece): boolean =>
  !!q.shared && v.pieces.every((o) => o.shared || q.box.y0 >= o.box.y1 - 1);

/** Od nejvzdálenějšího kusu: u ostrůvku zadní řada zůstane za přední (y roste od čela dozadu). */
const farFirst = (list: readonly AssemblyPiece[]) => [...list].sort((a, b) => b.box.y0 - a.box.y0);

/** Čelo celé sestavy; `children` = spotřebiče v přihrádkách, pod modrým obrysem výběru. */
export function FrontPic(p: {
  m: Model;
  v: AssemblyView;
  at: Place;
  sel: readonly string[];
  full: boolean;
  children?: ComponentChildren;
}) {
  const { m, v, at, sel } = p;
  const back = v.pieces.filter((q) => isBackdrop(v, q));
  return (
    <>
      {[...back, ...farFirst(v.pieces.filter((q) => !back.includes(q)))].map((q) => {
        const c = m.cabinets?.[q.id];
        if (!c) return null;
        if (q.shared)
          return q.boards.map((b) => (
            <R key={b.id} {...toPx(at, flat(b, 'front'))} c={sharedCls(sel.includes(q.id), false)} />
          ));
        return <FrontPiece key={q.id} m={m} c={c} q={q} at={at} full={p.full} />;
      })}
      {p.children}
      {back
        .filter((q) => sel.includes(q.id))
        .map((q) => (
          <R key={`v${q.id}`} {...toPx(at, flat(q.box, 'front'))} c="d-hl d-hidf" />
        ))}
      <Selected v={v} at={at} sel={sel} kind="front" />
    </>
  );
}

/** Modrý obrys vybraných kusů (2 px + světlá výplň); s Ctrl / Shift jich je víc. */
function Selected(p: { v: AssemblyView; at: Place; sel: readonly string[]; kind: AssemblyViewKind }) {
  return (
    <>
      {p.v.pieces
        .filter((x) => !x.shared && p.sel.includes(x.id))
        .map((q) => (
          <R key={q.id} {...toPx(p.at, flat(q.box, p.kind))} c="d-selp" />
        ))}
    </>
  );
}

const FRONTS = new Set(['door', 'drawerFront', 'glass', 'mirror']);

/** Kus v půdorysu: pod rovinou řezu obrys a vnitřní hrana čel, nad ní čárkovaně. */
function PlanPiece({ q, at }: { q: AssemblyPiece; at: Place }) {
  const r = flat(q.box, 'plan');
  if (q.box.z0 >= PLAN_CUT) return <R {...toPx(at, r)} c="d-hid" />;
  const fronts = q.boards.filter((b) => FRONTS.has(b.role));
  const y = fronts.length ? Math.max(...fronts.map((b) => b.y1)) : null;
  return (
    <>
      <R {...toPx(at, r)} c="d-out" />
      {y !== null && y < q.box.y1 && (
        <line
          x1={at.x + r.x0 * at.k}
          x2={at.x + r.x1 * at.k}
          y1={at.y - y * at.k}
          y2={at.y - y * at.k}
          class="d-th"
        />
      )}
    </>
  );
}

/** Společný díl v půdorysu: pod kusem (sokl) nebo nad rovinou řezu čárkovaně, jinak šedá deska. */
function hiddenInPlan(v: AssemblyView, q: AssemblyPiece): boolean {
  if (q.box.z0 >= PLAN_CUT) return true;
  // Pod kusem, který sahá výš a je vidět shora (sokl pod skříňkami, i když kus má vlastní spodek od podlahy).
  return v.pieces.some(
    (o) =>
      !o.shared &&
      o.box.z1 > q.box.z1 + 1 &&
      o.box.z0 < PLAN_CUT &&
      o.box.x0 < q.box.x1 &&
      o.box.x1 > q.box.x0 &&
      o.box.y0 < q.box.y1 &&
      o.box.y1 > q.box.y0,
  );
}

/** Půdorys celé sestavy. */
export function PlanPic(p: { v: AssemblyView; at: Place; sel: readonly string[]; marks: boolean }) {
  const { v, at, sel } = p;
  const members = v.pieces.filter((q) => !q.shared);
  return (
    <>
      {members
        .filter((q) => q.box.z0 < PLAN_CUT)
        .map((q) => (
          <PlanPiece key={q.id} q={q} at={at} />
        ))}
      {v.pieces
        .filter((q) => q.shared)
        .flatMap((q) =>
          (q.boards.length ? q.boards : [q.box]).map((b, i) => (
            <R
              key={`${q.id}${i}`}
              {...toPx(at, flat(b, 'plan'))}
              c={sharedCls(sel.includes(q.id), hiddenInPlan(v, q))}
            />
          )),
        )}
      {members
        .filter((q) => q.box.z0 >= PLAN_CUT)
        .map((q) => (
          <PlanPiece key={q.id} q={q} at={at} />
        ))}
      {p.marks &&
        members.map((q) => {
          const up = q.box.z0 >= PLAN_CUT;
          const x = at.x + ((q.box.x0 + q.box.x1) / 2) * at.k;
          const y =
            at.y -
            (up ? q.box.y0 + (q.box.y1 - q.box.y0) * 0.55 : q.box.y0 + (q.box.y1 - q.box.y0) * 0.25) * at.k;
          return (
            <Txt key={q.id} x={x} y={y + 4} c={`d-tagt${up ? ' up' : sel.includes(q.id) ? ' on2' : ''}`}>
              {q.mark}
            </Txt>
          );
        })}
      <Selected v={v} at={at} sel={sel} kind="plan" />
    </>
  );
}

/** Vybraný společný díl v půdorysu nad pracovní deskou, která ho jinak zakryje (sokl pod linkou). */
export function SharedOver({ v, at, sel }: { v: AssemblyView; at: Place; sel: readonly string[] }) {
  return (
    <>
      {v.pieces
        .filter((q) => q.shared && sel.includes(q.id))
        .flatMap((q) => q.boards.map((b) => <R key={b.id} {...toPx(at, flat(b, 'plan'))} c="d-hl d-hidf" />))}
    </>
  );
}

/** Nohy a rám stolu v řezu: řezané výrazně, za rovinou lehce; co je před rovinou, vidět není (řez se dívá doprava). */
function TableLegs({ q, at, cutX }: { q: AssemblyPiece; at: Place; cutX: number }) {
  return (
    <>
      {q.legs
        .filter((b) => b.x1 > cutX)
        .sort((a, b) => b.x0 - a.x0)
        .map((b, i) => (
          <R key={i} {...toPx(at, flat(b, 'section'))} c={b.x0 < cutX ? 'd-cut' : 'd-cut2'} />
        ))}
    </>
  );
}

/** Řez sestavou v místě kusu: řezané dílce kusů a dílů, kterými řez vede. Stůl je otevřený – jen deska a podnož. */
export function SectionPic(p: {
  m: Model;
  v: AssemblyView;
  at: Place;
  sel: readonly string[];
  cutX: number;
}) {
  const { v, at, sel, cutX } = p;
  const list = shown(v, 'section', cutX);
  const table = (q: AssemblyPiece) => !!p.m.cabinets?.[q.id]?.table;
  return (
    <>
      {list
        .filter((q) => !q.shared && (!table(q) || sel.includes(q.id)))
        .map((q) => (
          <R
            key={`o${q.id}`}
            {...toPx(at, flat(q.box, 'section'))}
            c={sel.includes(q.id) ? 'd-selp' : 'd-out'}
          />
        ))}
      {list.filter(table).map((q) => (
        <TableLegs key={`t${q.id}`} q={q} at={at} cutX={cutX} />
      ))}
      {list
        .filter((q) => !table(q))
        .flatMap((q) =>
          q.legs
            .filter((b, i) => q.legs.findIndex((o) => Math.abs(o.y0 - b.y0) < 0.1) === i)
            .map((b, i) => <R key={`${q.id}n${i}`} {...toPx(at, flat(b, 'section'))} c="d-cut2" />),
        )}
      {list.flatMap((q) =>
        q.boards
          .filter((b) => b.x0 < cutX && b.x1 > cutX)
          .map((b) => (
            <R
              key={`${q.id}${b.id}`}
              {...toPx(at, flat(b, 'section'))}
              c={q.shared ? sharedCls(sel.includes(q.id), false) : 'd-cut'}
            />
          )),
      )}
    </>
  );
}
