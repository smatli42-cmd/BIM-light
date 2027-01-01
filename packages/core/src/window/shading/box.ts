// Kastlík stínění jednoho okna (návrh venkovních žaluzií, příklady 1–5 a 8): z nastavení, skladby stěny a ostění
// spočítá svazek, kastlík, šířku žaluzie a výřez ve vrstvách před nosnou stěnou. Ukládá se jen nastavení (základ 4);
// řez, půdorys, pohled, 3D, výpis i IFC berou míry odsud přes reveal/build.ts.
// Souřadnice jako u okna (window/place.ts): x zleva v pohledu zevnitř, z nad spodkem otvoru, v od vnějšího líce.
import type { Model } from '../../model/types.ts';
import type { FrameLayer } from '../../junction/frame.ts';
import { NO_INSET, type Inset, type RevealStack } from '../../reveal/stack.ts';
import type { Profile } from '../cut.ts';
import type { FillPlace } from '../place.ts';
import { usualDepth } from './depth.ts';
import { BLINDS, isBlind, LIMITS, MIN_REAR } from './library.ts';
import { shadingBar, shadingSetting, shadingValues, type ShadingValues } from './setting.ts';
import { boxHeight, innerDepth, stackSize } from './size.ts';
import type { ShadingMount } from './types.ts';
import { shadingZone } from './zone.ts';

/**
 * Co s kastlíkem nejde: `room` = nevejde se (chybí `by` mm), `rear` = málo izolace, `stack` = svazek vyčnívá,
 * `frame` = rám zasahuje do lamel; `size` / `width` / `area` / `crank` = mimo vyráběné rozměry.
 */
export interface ShadingProblem {
  readonly kind: 'room' | 'rear' | 'depth' | 'stack' | 'frame' | 'size' | 'width' | 'area' | 'crank';
  readonly by: number;
}

export interface ShadingBox {
  readonly values: ShadingValues;
  readonly mount: ShadingMount;
  /** Provedení podle skladby, když ho uživatel nezadal. */
  readonly auto: ShadingMount;
  /** Světlá výška okna pod kastlíkem; u přiznaného i ta před osazením (`before`). */
  readonly clear: number;
  readonly before: number;
  readonly stack: number;
  /** Objednací míra: šířka × výška i se svazkem. */
  readonly size: { readonly width: number; readonly height: number };
  /** Výška kastlíku a ta, kterou by měl podle svazku. */
  readonly height: number;
  readonly autoHeight: number;
  /** Žaluzie na šířku [x0, x1] a kastlík i s bočními deskami. */
  readonly blind: readonly [number, number];
  readonly length: readonly [number, number];
  /** Spodní a horní hrana kastlíku nad spodkem otvoru. */
  readonly bottom: number;
  readonly top: number;
  /** Kastlík od líce [zpředu, zezadu] a z toho čelní deska. */
  readonly depth: readonly [number, number];
  readonly front: number;
  /** Horní deska (u přiznaného kastlíku žádná). */
  readonly board: number;
  /** Osa lamel a lišt od líce. */
  readonly axis: number;
  /** Líc nosné stěny; mezi ním a kastlíkem je izolace `rear`. */
  readonly core: number;
  readonly rear: number;
  /** Řeže kastlík vrstvy stěny? (Přiznaný ne, ani když se nevejde.) */
  readonly cuts: boolean;
  readonly problems: readonly ShadingProblem[];
}

export interface ShadingInput {
  readonly model: Model;
  readonly place: FillPlace;
  readonly layers: readonly FrameLayer[];
  readonly range: (i: number) => readonly [number, number];
  /** Ostění bez zalomení povrchu nahoře (kastlík je tam místo něj) a s ním (přiznaný kastlík). */
  readonly stack: (flatTop: boolean) => RevealStack;
  readonly profile: (inset: Inset) => Profile;
}

/** Stíní se okno a jde to u něj? Nastavení s výchozími hodnotami, nebo null. */
export function shadingAt(model: Model, p: FillPlace): ShadingValues | null {
  const s = shadingSetting(model, p.opening);
  const arc = p.wall.path.kind === 'arc' && Math.abs(p.wall.path.bulge) > 1e-9;
  return s && p.opening.fill && !shadingBar(p.type, arc) ? shadingValues(s) : null;
}

/** Nejužší místo ostění před rámem po všech vrstvách: boky (x) a horní hrana (z). */
function clearance(i: ShadingInput, stack: RevealStack) {
  let [x0, x1, z1] = [-Infinity, Infinity, Infinity];
  const before = stack.own.filter((_, k) => i.range(k)[0] < i.place.frameDepth);
  // Rám v líci stěny před sebou žádnou vrstvu nemá: platí otvor sám.
  (before.length ? before : [NO_INSET]).forEach((inset) => {
    const pr = i.profile(inset);
    const xs = pr.outline.map((q) => q.x);
    const top = Math.max(...pr.outline.map((q) => q.y));
    const near = pr.samples.filter((s) => s <= i.place.frameDepth);
    for (const v of near.length ? near : [i.place.frameDepth]) {
      const d = pr.delta(v);
      x0 = Math.max(x0, Math.min(...xs) - d.left);
      x1 = Math.min(x1, Math.max(...xs) + d.right);
      z1 = Math.min(z1, top + d.top);
    }
  });
  return { x0, x1, z1 };
}

function depths(s: ShadingValues, mount: ShadingMount, cover: number, inner: number) {
  const front = s.frontBoard ?? (mount === 'plaster' ? s.board : 0);
  const from = (mount === 'exposed' ? 0 : cover) + s.offset;
  return { front, depth: [from, from + front + inner] as const, axis: from + front + inner / 2 };
}

/** Meze výroby žaluzií podle katalogu; roletu a screen hlídá jen výška schránky. */
function limitsOf(b: Omit<ShadingBox, 'problems'>): ShadingProblem[] {
  const { kind, control } = b.values;
  if (!isBlind(kind)) return [];
  const { width, height } = b.size;
  const area = (width * height) / 1e6;
  const out: ShadingProblem[] = [];
  if (width < LIMITS.minWidth || width > LIMITS.maxWidth) out.push({ kind: 'width', by: width });
  if (area > BLINDS[kind].maxArea) out.push({ kind: 'area', by: area });
  else if (control === 'crank' && area > LIMITS.crankArea) out.push({ kind: 'crank', by: area });
  return out;
}

function problemsOf(b: Omit<ShadingBox, 'problems'>, over: boolean, frame: number): ShadingProblem[] {
  const out: ShadingProblem[] = [];
  const add = (kind: ShadingProblem['kind'], by: number) => by > 1e-6 && out.push({ kind, by });
  if (b.mount !== 'exposed') {
    add('room', -b.rear);
    if (b.rear >= 0) add('rear', b.rear < MIN_REAR ? MIN_REAR - b.rear : 0);
  }
  add('depth', (usualDepth(b.values.kind) ?? 0) - (b.depth[1] - b.depth[0] - b.front));
  add('stack', b.stack + b.board - b.height);
  add('frame', b.depth[1] - frame);
  if (over) add('size', 1);
  return [...out, ...limitsOf(b)];
}

export function shadingBox(i: ShadingInput): ShadingBox | null {
  const values = shadingAt(i.model, i.place);
  if (!values) return null;
  const { kind } = values;
  const zone = shadingZone(i.model, i.layers, i.range);
  const mount = values.mount ?? zone.mount;
  const exposed = mount === 'exposed';
  const c = clearance(i, i.stack(!exposed));
  const { stack, over } = stackSize(kind, c.z1, exposed);
  const board = exposed ? 0 : values.board;
  const autoHeight = boxHeight(kind, stack, board);
  const height = values.boxHeight ?? autoHeight;
  const d = depths(values, mount, zone.cover, values.boxDepth ?? innerDepth(kind, stack));
  const rear = zone.core - d.depth[1];
  const side = exposed ? 0 : values.board;
  const bottom = exposed ? c.z1 - height : c.z1;
  const box = {
    ...{ values, mount, auto: zone.mount, stack, height, autoHeight, bottom, board, rear, ...d },
    ...{ clear: bottom, before: c.z1, top: bottom + height, core: zone.core },
    size: { width: c.x1 - c.x0, height: exposed ? c.z1 : bottom + stack },
    blind: [c.x0, c.x1] as const,
    length: [c.x0 - side, c.x1 + side] as const,
    cuts: !exposed && rear > -1e-6,
  };
  return { ...box, problems: problemsOf(box, over, i.place.frameDepth) };
}
