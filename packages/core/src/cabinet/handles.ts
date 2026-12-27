// Úchytky čel skříně (připomínka uživatele 2026-12-11 / 6, E3; od J5 typ předmětu – handle-type.ts): kování,
// ne dílec – typ úchytky patří přihrádce (všechna její čela stejně), rozměry dá tvar typu, poloha se odvodí z čela. Kreslí se jako malá tělesa před čelem
// (pohled, řez, 3D z cabinetSolids) a v seznamu dílců jako řádek kování. Poloha (Rozhodl Code): dvířka –
// svisle 40 mm od hrany úchytky; spodní skříňka u horního okraje, horní u spodního, vysoká ve výšce 1050 mm
// nad podlahou; zásuvka – vodorovně uprostřed čela. Úchytková lišta po celé horní hraně čela.
import { frontCellOf } from './front-grid.ts';
import { cabinetRails } from './rails.ts';
import { boardBox, type LocalBox } from './frame.ts';
import { sharedClips } from '../furniture-assembly/plinth-legs.ts';
import { CLIP_NAME, legRows } from './legs.ts';
import { panelRows, panelsOnCabinet, supportRows } from '../furniture/panel-rows.ts';
import { customPartRows } from './custom-parts.ts';
import { graphicRows } from './graphic-rows.ts';
import { fittingRows, type FittingKind } from './fittings.ts';
import { itemFittingRows } from './item-fittings.ts';
import { flapOf } from './door-types.ts';
import { doorHingeCount, frontHardware } from './front-hardware.ts';
import { frontStyleOf } from './front-style.ts';
import type { Model } from '../model/types.ts';
import { hingeEdges, isFront } from './roles.ts';
import { isPullout } from './shelves-gen.ts';
import type { Board, Cabinet } from './types.ts';
import type { Id } from '../ids/index.ts';
import type { ItemShape } from '../item/types.ts';
import { typeTemplate } from '../item/template-for.ts';
import type { HandleShape } from './handle-custom.ts';
import {
  handleInfo,
  type CabinetHandleKind,
  type CabinetHandleSpec,
  type HandleTypeInfo,
} from './handle-type.ts';

export interface CabinetHandle {
  readonly frontId: string;
  readonly kind: CabinetHandleKind;
  /** Typ předmětu úchytky; tlačný otvírač null. */
  readonly typeId: Id | null;
  /** Délka do seznamu kování (rozteč madla, délka lišty; knoflík Ø). */
  readonly length: number;
  /** Kvádr před čelem v lokální soustavě skříně; tlačný otvírač žádný. U vlastního madla obálka těles. */
  readonly box: LocalBox | null;
  /** Tělesa vlastního madla (STAV-p2b KOV); vestavěné úchytky kreslí kvádr `box`. */
  readonly custom?: HandleShape;
  /** Úchytková lišta na dolní hraně čela (výklop nahoru). */
  readonly low?: boolean;
}

const EDGE_OFFSET = 40;
const END_OFFSET = 60;
const TALL_AT = 1050;

/** Střed úchytky dvířek na výšku (lokální z) podle polohy čela nad podlahou. */
function doorZ(c: Cabinet, k: LocalBox, len: number): number {
  const [bottom, top] = [c.elevation + k.z, c.elevation + k.z + k.dz];
  const margin = 60 + len / 2;
  const abs = top <= 1100 ? top - margin : bottom >= 1300 ? bottom + margin : TALL_AT;
  const lo = bottom + Math.min(margin, k.dz / 2);
  const hi = top - Math.min(margin, k.dz / 2);
  return Math.min(Math.max(abs, lo), hi) - c.elevation;
}

/** Kvádr úchytky na čele: rozměry z tvaru typu (šablona madla / knoflíku / lišty), poloha z pravidla. */
function handleBox(c: Cabinet, b: Board, spec: CabinetHandleSpec, info: HandleInfo): LocalBox | null {
  if (!info.type || info.kind === 'push') return null;
  const shape = info.shape;
  const k = boardBox(b);
  if (info.kind === 'edge') {
    const len = Math.min(info.size || k.dx, k.dx);
    const [lip, out] = [shape.depth, shape.height];
    // Výklop se bere za dolní hranu.
    const z = flapOf(b) === 'top' ? k.z : k.z + k.dz - lip;
    return { x: k.x + (k.dx - len) / 2, y: k.y - out, z, dx: len, dy: out, dz: lip };
  }
  const drawer = b.role === 'drawerFront';
  const [size, len, depth] = [shape.width, shape.depth, shape.height];
  const flat = isFlat(b, spec, info);
  // Vlastní madlo se nezkracuje (Rozhodl Code KOV 5) – větší než čelo hlásí příkaz.
  const fit = (room: number) => (info.custom ? len : Math.min(len, room - 20));
  const [w, h] = flat ? [fit(k.dx), size] : [size, fit(k.dz)];
  // Vodorovné madlo a zásuvka na střed šířky, svislé u hrany dvířek na straně úchytky.
  let xc = k.x + k.dx / 2;
  if (!drawer && !flat && !flapOf(b)) {
    const xh = hingeEdges(b).handle;
    const off = Math.min(spec.side ?? EDGE_OFFSET, k.dx / 2);
    xc = xh > k.x + k.dx / 2 ? xh - off : xh + off;
  }
  const z = handleZ(c, b, h, spec) - h / 2;
  return { x: xc - w / 2, y: k.y - depth, z, dx: w, dy: depth, dz: h };
}

/** Madlo vodorovně: zásuvka, výklop a sklopná dvířka výchozí, ostatní dvířka svisle, knoflík nikdy. */
const isFlat = (b: Board, spec: CabinetHandleSpec, info: HandleInfo) =>
  info.kind === 'bar' &&
  (spec.orient ?? (b.role === 'drawerFront' || flapOf(b) ? 'horizontal' : 'vertical')) === 'horizontal';

/** Střed úchytky na výšku (lokální z): nahoře / dole s odsazením od hrany, uprostřed, nebo podle pravidla. */
function handleZ(c: Cabinet, b: Board, h: number, spec: CabinetHandleSpec): number {
  const k = boardBox(b);
  const flap = flapOf(b);
  // Výklop a sklopná dvířka mají úchytku naproti závěsům.
  const rule = b.role === 'drawerFront' ? 'middle' : flap === 'top' ? 'bottom' : flap ? 'top' : null;
  const place = spec.place ?? rule;
  if (!place) return doorZ(c, k, h);
  const off = Math.min(spec.edge ?? END_OFFSET, Math.max(0, (k.dz - h) / 2));
  if (place === 'top') return k.z + k.dz - off - h / 2;
  if (place === 'bottom') return k.z + off + h / 2;
  return k.z + k.dz / 2;
}

interface HandleInfo extends HandleTypeInfo {
  readonly shape: ItemShape;
}

/** Druh, typ a tvar úchytky pravidla (tvar jednou na typ). */
function infoOf(model: Model | undefined, spec: CabinetHandleSpec, cache: Map<string, HandleInfo | null>) {
  const key = spec.typeId ?? '';
  if (cache.has(key)) return cache.get(key) ?? null;
  const i = handleInfo(model, spec);
  const out = i && {
    ...i,
    shape: i.type && model ? typeTemplate(model, i.type).build(i.type.params) : NO_SHAPE,
  };
  cache.set(key, out);
  return out;
}

const NO_SHAPE: ItemShape = {
  width: 0,
  depth: 0,
  height: 0,
  boxes: [],
  plan: { coarse: [], medium: [], fine: [] },
};

/** Úchytky všech čel skříně (čela bez úchytky v přihrádce nemají; chybějící typ se nekreslí). */
export function cabinetHandles(c: Cabinet, model: Model | undefined): CabinetHandle[] {
  const cache = new Map<string, HandleInfo | null>();
  return c.boards.flatMap((b) => {
    if (!isFront(b)) return [];
    const spec = frontCellOf(c, b)?.handle;
    const info = spec && infoOf(model, spec, cache);
    if (!spec || !info) return [];
    const box = handleBox(c, b, spec, info);
    const length = info.kind === 'edge' ? Math.round(box?.dx ?? 0) : info.size;
    const custom = info.custom && box && { shape: info.shape, flat: isFlat(b, spec, info) };
    const low = info.kind === 'edge' && flapOf(b) === 'top';
    const h = {
      frontId: b.id,
      kind: info.kind,
      typeId: info.type?.id ?? null,
      length,
      box,
      ...(low && { low }),
    };
    return [custom ? { ...h, custom } : h];
  });
}

/** Řádek kování úchytky: jméno typu (lišta po celé hraně + délka), tlačný otvírač bez typu. */
function handleRowName(model: Model | undefined, h: CabinetHandle): string {
  const t = h.typeId ? model?.itemTypes[h.typeId] : undefined;
  if (!t) return 'Tlačný otvírač';
  return h.kind === 'edge' && !t.params.length ? `${t.name} ${h.length} mm` : t.name;
}

export interface FittingRow {
  readonly name: string;
  readonly kind:
    | CabinetHandleKind
    | FittingKind
    | 'base'
    | 'accessory'
    | 'rail'
    | 'railPullout'
    | 'glassHinge'
    | 'hinge'
    | 'lift'
    | 'runner'
    | 'track'
    | 'roller'
    | 'guide'
    | 'frame'
    | 'leg'
    | 'plinthClip';
  readonly length: number;
  readonly count: number;
  /** Čalounění: rozměr pole, čistá plocha potahu (m²) a knoflíky na všech polích. */
  readonly width?: number;
  readonly thickness?: number;
  readonly area?: number;
  readonly buttons?: number;
  /** Materiál a typ vlastního dílu z 3D šablony. */
  readonly material?: string;
  readonly typeId?: string;
}

/** Kování skříně do seznamu: stejné úchytky sečtené. */
/** `model` = i celoskleněná čela ze stylů (A3c); bez něj jen prosklení E4c. */
export function cabinetFittings(c: Cabinet, model?: Model): FittingRow[] {
  const rows = new Map<string, FittingRow>();
  for (const h of cabinetHandles(c, model)) {
    const key = `${h.typeId ?? 'push'}|${h.length}`;
    const r = rows.get(key);
    const name = handleRowName(model, h);
    rows.set(key, { name, kind: h.kind, length: h.length, count: (r?.count ?? 0) + 1 });
  }
  // Šatní tyče (A2): pevná = délka + 2 držáky, výsuvná = kus kování; zvlášť řádky.
  for (const r of cabinetRails(c)) {
    const key = `${r.kind}|${r.length}|${r.profile?.id ?? ''}`;
    const name =
      r.kind === 'fixed'
        ? `Šatní tyč ${r.profile?.name ?? 'ovál 30 × 15'}, délka ${r.length} mm (2 držáky)`
        : `Výsuvná šatní tyč, délka ${r.length} mm`;
    const kind = r.kind === 'fixed' ? 'rail' : 'railPullout';
    rows.set(key, { name, kind, length: r.length, count: (rows.get(key)?.count ?? 0) + 1 });
  }
  // Nastavitelná police leží na 4 kolících v řadě děr po 32 mm (připomínka uživatele – police 2); výsuvná na výsuvech.
  const pins = 4 * c.boards.filter((b) => b.role === 'shelfAdjustable' && !isPullout(b)).length;
  if (pins)
    rows.set('pin', { name: 'Kolík police Ø 5 mm (řada děr po 32 mm)', kind: 'pin', length: 5, count: pins });
  // Kování na dílcích a závěsy celoskleněných dvířek (E4b, E4c).
  for (const f of fittingRows(c)) rows.set(`fit|${f.kind}|${f.length}|${f.name}`, f);
  for (const [k, f] of customPartRows(model, c)) rows.set(`part|${k}`, f);
  // Grafika na dílcích (atyp A6).
  for (const g of graphicRows(model, c)) rows.set(`graphic|${g.name}`, g);
  // Doplňky stolu (J3): průchodky, blok zásuvek, zásuvka pod deskou, kabelový žlab – předměty na dílcích.
  for (const a of itemFittingRows(model, c.id)) rows.set(`acc|${a.name}`, a);
  // Samostatné čalouněné panely na dílcích a podpěry panelů mezi skříněmi (STAV-nabytek-atyp / panel 7).
  const panels = model ? panelsOnCabinet(model, c.id) : [];
  if (model && panels.length)
    [...panelRows(model, panels), ...supportRows(model, panels)].forEach((r, i) => rows.set(`panel|${i}`, r));
  const glassHinges = c.boards.reduce(
    (n, b) => n + (b.role === 'door' && frontStyleOf(model, c, b)?.kind === 'glass' ? doorHingeCount(b) : 0),
    0,
  );
  if (glassHinges)
    rows.set('glassHinge', { name: 'Závěs na sklo', kind: 'glassHinge', length: 0, count: glassHinges });
  // Sokl na nožkách (navrh-nozky 3.4): nožky podle řady a klipy vlastní lišty.
  for (const l of legRows(c)) rows.set(l.kind, { ...l, length: 0 });
  const clips = model && c.shared ? sharedClips(model, c) : 0;
  if (clips) rows.set('plinthClip', { name: CLIP_NAME, kind: 'plinthClip', length: 0, count: clips });
  // Závěsy dvířek a výsuvy zásuvek (test pult recepce přes MCP).
  for (const h of frontHardware(c, model)) rows.set(`hw|${h.name}`, h);
  return [...rows.values()];
}
