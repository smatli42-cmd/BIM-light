// Skříň zepředu v obrázku panelu (schválená maketa var. A, draw.js): obrys, sokl a buď vnitřek bez dvířek
// (`in`), nebo čela se stylem, úchytkami a značkou otevírání (`front`). Modré je jen to, co skupina mění.
// Obdélníky dílců počítá elevation.ts z jádra; tady se jen převedou na body obrázku.
import type { PlanePolygon, Vec2 } from '@bim-light/core';
import type { ComponentChildren } from 'preact';
import { useId } from 'preact/hooks';
import type { FrontCut } from '../cabinet-editor/solid-shapes.ts';
import { R, L, type Px } from './draw.tsx';
import { Face, PlacedHandle, Slide, Swing } from './face-pic.tsx';
import type { ElevBoard, ElevFront, ElevHandle, Elevation, Rect } from './elevation.ts';

/** Umístění skříně v obrázku: levý dolní roh a bodů na mm. */
export interface Place {
  readonly x: number;
  readonly y: number;
  readonly k: number;
}

/** Vybrané přihrádky (pořadí v `spaces`); null = žádná. */
type Picked = readonly number[] | null;

/** Nejmenší tloušťka police a mezera mezi čely jedné přihrádky (body obrázku), ať se čáry neslijí. */
const MIN_SHELF = 2.4;
const MIN_GAP = 1.6;
/** Nejmenší výška šatní tyče v obrázku (body). */
const MIN_RAIL = 2.6;

export const toPx = ({ x, y, k }: Place, r: Rect): Px => ({
  x: x + r.x0 * k,
  y: y - r.z1 * k,
  w: (r.x1 - r.x0) * k,
  h: (r.z1 - r.z0) * k,
});

/** Body mnohoúhelníku (mm) pro SVG. */
export const polyPx = ({ x, y, k }: Place, ps: readonly Vec2[]) =>
  ps.map((p) => `${x + p.x * k},${y - p.y * k}`).join(' ');

/** Skříň vložená do obrázku s okraji [nahoře, vpravo, dole, vlevo]. */
export function fitElevation(e: Elevation, w: number, h: number, pad: readonly number[]): Place {
  const [t = 0, r = 0, b = 0, l = 0] = pad;
  const k = Math.min((w - r - l) / e.w, (h - t - b) / e.h);
  return { k, x: l + (w - r - l - e.w * k) / 2, y: h - b };
}

/** Čelo v bodech; sousední čela téže přihrádky od sebe odstoupí aspoň na čitelnou mezeru. */
function frontPx(at: Place, f: ElevFront, all: readonly ElevFront[]): Px {
  const r = toPx(at, f);
  const near = (a: number, b: number) => {
    const gap = (b - a) * at.k;
    return gap > -0.1 && gap < MIN_GAP ? (MIN_GAP - gap) / 2 : 0;
  };
  const own = all.filter((o) => o !== f && o.space === f.space && f.space >= 0);
  const cut = (of: (o: ElevFront) => number) => Math.max(0, ...own.map(of));
  const same = (a: number, b: number) => Math.abs(a - b) < 1;
  const left = cut((o) => (same(o.z0, f.z0) ? near(o.x1, f.x0) : 0));
  const right = cut((o) => (same(o.z0, f.z0) ? near(f.x1, o.x0) : 0));
  const up = cut((o) => (same(o.x0, f.x0) ? near(f.z1, o.z0) : 0));
  const down = cut((o) => (same(o.x0, f.x0) ? near(o.z1, f.z0) : 0));
  return { x: r.x + left, y: r.y + up, w: r.w - left - right, h: r.h - up - down };
}

const outlinePath = (at: Place, o: PlanePolygon, f = (ps: readonly Vec2[]) => ps) =>
  [o.outer, ...o.holes].map((ps) => `M${polyPx(at, f(ps))}Z`).join('');

/** Dílec: obdélník, nebo skutečný tvar nakresleného obrysu. */
const Panel = ({ b, at }: { b: ElevBoard; at: Place }) =>
  b.outline ? (
    <path class="d-bd" fill-rule="evenodd" d={outlinePath(at, b.outline)} />
  ) : (
    <R {...toPx(at, b)} c="d-bd" />
  );

function Shelves({ e, at, c }: { e: Elevation; at: Place; c: string }) {
  return (
    <>
      {e.inside.map((s, i) => {
        const r = toPx(at, s);
        const h = Math.max(r.h, MIN_SHELF);
        return <R key={i} {...r} y={r.y - (h - r.h) / 2} h={h} c={c} />;
      })}
    </>
  );
}

function Rails({ e, at }: { e: Elevation; at: Place }) {
  return (
    <>
      {e.rails.map((r, i) => {
        // Malý obrázek: tyč aspoň na čitelnou výšku, ať obě hrany nesplynou v jednu čáru.
        const zc = (r.z0 + r.z1) / 2;
        const k = Math.max(1, MIN_RAIL / ((r.z1 - r.z0) * at.k));
        return r.parts.map((ps, j) => (
          <polygon
            key={`${i}:${j}`}
            points={polyPx(
              at,
              ps.map((p) => ({ x: p.x, y: zc + (p.y - zc) * k })),
            )}
            class="d-rail"
          />
        ));
      })}
    </>
  );
}

/** Bez dvířek: desky, police, tyče; zásuvky jen čárkovaně. Vybraná přihrádka má podklad. */
function Inside({ e, at, sel, hl }: { e: Elevation; at: Place; sel: Picked; hl: boolean }) {
  return (
    <>
      {e.body.map((b, i) => (
        <Panel key={i} b={b} at={at} />
      ))}
      {e.spaces.map((s, i) => sel?.includes(i) && <R key={i} {...toPx(at, s)} c="d-pick" />)}
      <Shelves e={e} at={at} c={hl ? 'd-hl' : 'd-bd'} />
      {e.spaces.flatMap((s, i) => {
        const r = toPx(at, s);
        return Array.from({ length: Math.max(0, s.drawers - 1) }, (_, j) => {
          const y = r.y + (r.h * (j + 1)) / s.drawers;
          return <L key={`${i}:${j}`} x1={r.x} y1={y} x2={r.x + r.w} y2={y} c="d-hid" />;
        });
      })}
      <Rails e={e} at={at} />
    </>
  );
}

/** Nejmenší čitelná velikost vlastní úchytky (body obrázku). */
const MIN_OWN = 4;

/** Úchytka na čele: vlastní šablona skutečným obrysem (malý zvětší kolem středu), vestavěná svou značkou. */
function Handle({ h, at }: { h: ElevHandle; at: Place }) {
  if (!h.box) return null;
  const r = toPx(at, h.box);
  if (!h.outlines.length) return <PlacedHandle kind={h.kind} r={r} k={at.k} />;
  const s = Math.max(1, MIN_OWN / Math.max(r.w, r.h));
  const [cx, cy] = [(h.box.x0 + h.box.x1) / 2, (h.box.z0 + h.box.z1) / 2];
  const grown = (ps: readonly Vec2[]) => ps.map((p) => ({ x: cx + (p.x - cx) * s, y: cy + (p.y - cy) * s }));
  return (
    <>
      {h.outlines.map((o, i) => (
        <path key={i} class="d-hd" fill-rule="evenodd" d={outlinePath(at, o, grown)} />
      ))}
    </>
  );
}

/** S čely: otevřená přihrádka ukáže desky korpusu (hrany tloušťky boků, dna a stropu) a police, čela je
 *  zakryjí (plné výplně); vybraná přihrádka je modře. */
function Fronts(p: { e: Elevation; at: Place; sel: Picked; hl: boolean; mark: boolean }) {
  const { e, at, sel, hl } = p;
  return (
    <>
      {e.body.map((b, i) => (
        <Panel key={`b${i}`} b={b} at={at} />
      ))}
      <Shelves e={e} at={at} c="d-bd" />
      <Rails e={e} at={at} />
      {e.fronts.map((f) => {
        const r = frontPx(at, f, e.fronts);
        return (
          <g key={f.id}>
            <Clip at={at} area={f.outline && [f.outline.outer]} lines={f.outline && [f.outline.outer]}>
              <Face r={r} style={f.style} k={at.k} on={hl && (!sel || sel.includes(f.space))} />
            </Clip>
            {(p.mark || f.appliance) && f.hinge && <Swing r={r} hinge={f.hinge} />}
            {p.mark && f.slide !== undefined && <Slide r={r} dir={f.slide} />}
            {f.handle && <Handle h={f.handle} at={at} />}
          </g>
        );
      })}
      {hl &&
        e.spaces.map((s, i) => s.open && sel?.includes(i) && <R key={i} {...toPx(at, s.hit)} c="d-pick" />)}
    </>
  );
}

/** Průhledné plochy přihrádek: klik nebo Enter vybere přihrádku. */
function Hits({ e, at, pick }: { e: Elevation; at: Place; pick: (i: number) => void }) {
  return (
    <>
      {e.spaces.map((s, i) => {
        const r = toPx(at, s.hit);
        return (
          <rect
            key={i}
            class="d-hit"
            data-testid={`cp-space-${i + 1}`}
            x={r.x}
            y={r.y}
            width={Math.max(0, r.w)}
            height={Math.max(0, r.h)}
            role="button"
            tabIndex={0}
            aria-label={`Přihrádka ${i + 1}`}
            onClick={() => pick(i)}
            onKeyDown={(ev) => {
              if (ev.key !== 'Enter' && ev.key !== ' ') return;
              ev.preventDefault();
              pick(i);
            }}
          />
        );
      })}
    </>
  );
}

type Polys = readonly (readonly Vec2[])[];

/** Obsah oříznutý na plochu `area` s obrysy seříznutých dílců; bez plochy beze změny. */
function Clip(p: {
  at: Place;
  area?: Polys | undefined;
  lines?: Polys | undefined;
  children: ComponentChildren;
}) {
  const id = useId();
  if (!p.area) return <>{p.children}</>;
  const polys = (list: Polys, c?: string) =>
    list.map((ps, i) => <polygon key={i} points={polyPx(p.at, ps)} class={c} />);
  return (
    <>
      <clipPath id={id}>{polys(p.area)}</clipPath>
      <g clip-path={`url(#${id})`}>{p.children}</g>
      {polys(p.lines ?? [], 'd-th')}
    </>
  );
}

/** Obrysy piktogramů, textů a log na dílcích. */
export const Graphics = ({ rings, at }: { rings: Polys; at: Place }) =>
  rings.length ? (
    <path
      class="d-th"
      fill="none"
      data-testid="cab-graphics"
      d={rings.map((r) => `M${polyPx(at, r)}Z`).join('')}
    />
  ) : null;

export function ElevationBody(p: {
  e: Elevation;
  at: Place;
  mode: 'in' | 'front';
  /** Vybraná přihrádka nebo víc přihrádek; null = žádná. */
  sel?: number | Picked;
  /** Zvýraznit to, co skupina mění (police u Vnitřku, čela u Čel). */
  hl?: boolean;
  mark?: boolean;
  /** Zvýraznit sokl nebo lišty (otevřená skupina Sokl / Dolištování); lišty a kování kreslí jen s `full`. */
  part?: 'sokl' | 'listy' | undefined;
  full?: boolean;
  /** Nožky pod korpusem: za lištou čárkovaně, bez lišty plně. */
  legs?: boolean;
  /** Seříznutí šikminou (velká kresba a malé pohledy editoru). */
  cut?: FrontCut | null;
  pick?: (i: number) => void;
}) {
  const { e, at, hl = false } = p;
  const sel = typeof p.sel === 'number' ? [p.sel] : (p.sel ?? null);
  return (
    <>
      {p.full &&
        e.fillers.map((r, i) => <R key={i} {...toPx(at, r)} c={p.part === 'listy' ? 'd-hl' : 'd-bd'} />)}
      <Clip at={at} area={p.cut?.body} lines={p.cut?.bodyLines}>
        <R {...toPx(at, { x0: 0, x1: e.w, z0: 0, z1: e.h })} c="d-out" />
      </Clip>
      {e.plinth && <R {...toPx(at, e.plinth)} c={p.part === 'sokl' ? 'd-hl' : 'd-bd'} />}
      {p.legs && e.legs.map((r, i) => <R key={i} {...toPx(at, r)} c={e.plinth ? 'd-hid' : 'd-bd'} />)}
      {p.mode === 'in' ? (
        <Clip at={at} area={p.cut?.body} lines={p.cut?.bodyLines}>
          <Inside e={e} at={at} sel={sel} hl={hl} />
        </Clip>
      ) : (
        <Clip at={at} area={p.cut?.fronts} lines={p.cut?.frontLines}>
          <Fronts e={e} at={at} sel={sel} hl={hl} mark={!!p.mark} />
        </Clip>
      )}
      {p.full && <Graphics rings={e.graphics[p.mode]} at={at} />}
      {p.full && e.fittings.map((r, i) => <R key={i} {...toPx(at, r)} c="d-bd" />)}
      {p.pick && <Hits e={e} at={at} pick={p.pick} />}
    </>
  );
}
