// Úchytky čel skříně (připomínka uživatele 2026-12-11 / 6, E3): kování, ne dílec – druh a délka patří
// přihrádce (všechna její čela stejně), poloha se odvodí z čela. Kreslí se jako malá tělesa před čelem
// (pohled, řez, 3D z cabinetSolids) a v seznamu dílců jako řádek kování. Poloha (Rozhodl Code): dvířka –
// svisle 40 mm od hrany úchytky; spodní skříňka u horního okraje, horní u spodního, vysoká ve výšce 1050 mm
// nad podlahou; zásuvka – vodorovně uprostřed čela. Úchytková lišta po celé horní hraně čela.
import { frontCellOf } from './front-grid.ts';
import { cabinetRails } from './rails.ts';
import { boardBox, type LocalBox } from './frame.ts';
import { fittingRows, type FittingKind } from './fittings.ts';
import { itemFittingRows } from './item-fittings.ts';
import { frontHardware } from './front-hardware.ts';
import { frontStyleOf } from './front-style.ts';
import { hingeCount } from './glazing.ts';
import type { Model } from '../model/types.ts';
import { hingeEdges, isFront } from './roles.ts';
import { isPullout } from './shelves-gen.ts';
import type { Board, Cabinet } from './types.ts';

/** Druh úchytky: madlo (rozteč), knoflík, úchytková lišta po hraně, bez úchytky (tlačný otvírač). */
export type CabinetHandleKind = 'bar' | 'knob' | 'edge' | 'push';
export const CABINET_HANDLE_KINDS: readonly CabinetHandleKind[] = ['bar', 'knob', 'edge', 'push'];
export const CABINET_HANDLE_NAMES: Record<CabinetHandleKind, string> = {
  bar: 'madlo',
  knob: 'knoflík',
  edge: 'úchytková lišta',
  push: 'tlačný otvírač',
};
/** Řada roztečí madel (mm) – opakovaný klik vybere další. */
export const BAR_LENGTHS = [96, 128, 160, 192, 256, 320] as const;

/** Natočení madla: svisle / vodorovně. */
export type HandleOrient = 'vertical' | 'horizontal';
export const HANDLE_ORIENTS: readonly HandleOrient[] = ['vertical', 'horizontal'];
/** Výška úchytky na čele: nahoře / uprostřed / dole. */
export type HandlePlace = 'top' | 'middle' | 'bottom';
export const HANDLE_PLACES: readonly HandlePlace[] = ['top', 'middle', 'bottom'];

export interface CabinetHandleSpec {
  readonly kind: CabinetHandleKind;
  /** Madlo: rozteč šroubů (mm, výchozí 160); lišta: délka (chybí = celá hrana čela). */
  readonly length?: number;
  /** Madlo: svisle / vodorovně; chybí = dvířka svisle, zásuvka vodorovně. */
  readonly orient?: HandleOrient;
  /** Výška na čele; chybí = podle polohy skříňky (dvířka) / uprostřed (zásuvka). */
  readonly place?: HandlePlace;
  /** Odsazení osy svislé úchytky od hrany dvířek na straně úchytky (mm); chybí = 40. */
  readonly side?: number;
  /** Odsazení úchytky od horní / dolní hrany čela u polohy nahoře / dole (mm); chybí = 60. */
  readonly edge?: number;
}

export interface CabinetHandle {
  readonly frontId: string;
  readonly kind: CabinetHandleKind;
  /** Délka do seznamu kování (rozteč madla, délka lišty; knoflík Ø). */
  readonly length: number;
  /** Kvádr před čelem v lokální soustavě skříně; tlačný otvírač žádný. */
  readonly box: LocalBox | null;
}

const EDGE_OFFSET = 40;
const END_OFFSET = 60;
const DEPTH = 28;
const BAR = 12;
const KNOB = 30;
const LIP = 20;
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

function handleBox(c: Cabinet, b: Board, spec: CabinetHandleSpec): LocalBox | null {
  const k = boardBox(b);
  const y = k.y - DEPTH;
  if (spec.kind === 'push') return null;
  if (spec.kind === 'edge') {
    const len = Math.min(spec.length ?? k.dx, k.dx);
    return {
      x: k.x + (k.dx - len) / 2,
      y: k.y - LIP / 2,
      z: k.z + k.dz - LIP,
      dx: len,
      dy: LIP / 2,
      dz: LIP,
    };
  }
  const drawer = b.role === 'drawerFront';
  const size = spec.kind === 'knob' ? KNOB : BAR;
  const len = spec.kind === 'knob' ? KNOB : (spec.length ?? 160) + 2 * BAR;
  const flat = spec.kind === 'bar' && (spec.orient ?? (drawer ? 'horizontal' : 'vertical')) === 'horizontal';
  const [w, h] = flat ? [Math.min(len, k.dx - 20), size] : [size, Math.min(len, k.dz - 20)];
  // Vodorovné madlo a zásuvka na střed šířky, svislé u hrany dvířek na straně úchytky.
  let xc = k.x + k.dx / 2;
  if (!drawer && !flat) {
    const xh = hingeEdges(b).handle;
    const off = Math.min(spec.side ?? EDGE_OFFSET, k.dx / 2);
    xc = xh > k.x + k.dx / 2 ? xh - off : xh + off;
  }
  return { x: xc - w / 2, y, z: handleZ(c, k, h, spec, drawer) - h / 2, dx: w, dy: DEPTH, dz: h };
}

/** Střed úchytky na výšku (lokální z): nahoře / dole s odsazením od hrany, uprostřed, nebo podle pravidla. */
function handleZ(c: Cabinet, k: LocalBox, h: number, spec: CabinetHandleSpec, drawer: boolean): number {
  const place = spec.place ?? (drawer ? 'middle' : null);
  if (!place) return doorZ(c, k, h);
  const off = Math.min(spec.edge ?? END_OFFSET, Math.max(0, (k.dz - h) / 2));
  if (place === 'top') return k.z + k.dz - off - h / 2;
  if (place === 'bottom') return k.z + off + h / 2;
  return k.z + k.dz / 2;
}

/** Úchytky všech čel skříně (čela bez úchytky v přihrádce nemají). */
export function cabinetHandles(c: Cabinet): CabinetHandle[] {
  return c.boards.flatMap((b) => {
    if (!isFront(b)) return [];
    const spec = frontCellOf(c, b)?.handle;
    if (!spec) return [];
    const box = handleBox(c, b, spec);
    const length =
      spec.kind === 'knob' ? KNOB : spec.kind === 'edge' ? Math.round(box?.dx ?? 0) : (spec.length ?? 160);
    return [{ frontId: b.id, kind: spec.kind, length: spec.kind === 'push' ? 0 : length, box }];
  });
}

export interface FittingRow {
  readonly name: string;
  readonly kind:
    | CabinetHandleKind
    | FittingKind
    | 'accessory'
    | 'rail'
    | 'railPullout'
    | 'glassHinge'
    | 'hinge'
    | 'runner'
    | 'track'
    | 'roller'
    | 'guide'
    | 'frame';
  readonly length: number;
  readonly count: number;
}

/** Kování skříně do seznamu: stejné úchytky sečtené. */
/** `model` = i celoskleněná čela ze stylů (A3c); bez něj jen prosklení E4c. */
export function cabinetFittings(c: Cabinet, model?: Model): FittingRow[] {
  const rows = new Map<string, FittingRow>();
  for (const h of cabinetHandles(c)) {
    const key = `${h.kind}|${h.length}`;
    const r = rows.get(key);
    const name =
      h.kind === 'bar'
        ? `Madlo rozteč ${h.length} mm`
        : h.kind === 'knob'
          ? `Knoflík Ø ${h.length} mm`
          : h.kind === 'edge'
            ? `Úchytková lišta ${h.length} mm`
            : 'Tlačný otvírač';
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
  for (const f of fittingRows(c)) rows.set(`fit|${f.kind}|${f.length}`, f);
  // Doplňky stolu (J3): průchodky, blok zásuvek, zásuvka pod deskou, kabelový žlab – předměty na dílcích.
  for (const a of itemFittingRows(model, c.id)) rows.set(`acc|${a.name}`, a);
  const glassHinges = c.boards.reduce(
    (n, b) =>
      n + (b.role === 'door' && frontStyleOf(model, c, b)?.kind === 'glass' ? hingeCount(boardBox(b).dz) : 0),
    0,
  );
  if (glassHinges)
    rows.set('glassHinge', { name: 'Závěs na sklo', kind: 'glassHinge', length: 0, count: glassHinges });
  // Závěsy dvířek a výsuvy zásuvek (test pult recepce přes MCP).
  for (const h of frontHardware(c, model)) rows.set(`hw|${h.name}`, h);
  return [...rows.values()];
}
