// Přetažení vnějšího zateplení přes rám okna (pokyn uživatele 2026-11-30, česká praxe ETICS: izolace
// v ostění přesahuje přes rám 20–30 mm). Vnější izolace stěny se u okna přetáhne do otvoru o „přesah“
// a v ostění pokračuje až k vnějšímu líci rámu; vnější povrchové vrstvy ji obalí. Platí jen pro okna
// a dveře ve stěně s vnější izolační vrstvou (mezi vnějším lícem a jádrem). Počítá se z modelu.
import type { FrameLayer } from '../junction/frame.ts';
import type { Model } from '../model/types.ts';
import { fillPlace } from '../window/place.ts';
import type { Opening } from './types.ts';

/** Výchozí přetažení zateplení přes rám (mm). */
export const DEFAULT_INSULATION_OVERLAP = 30;

export interface ExteriorOverlap {
  /** O kolik izolace zasahuje do otvoru (mm). */
  readonly ov: number;
  /** Strana vnějšího líce: −1 = menší offsety, +1 = větší. */
  readonly dir: -1 | 1;
  /** Vnější izolační a povrchové vrstvy (indexy). */
  readonly insulation: ReadonlySet<number>;
  readonly finishes: ReadonlySet<number>;
  /** Pás izolace v ostění od izolace k líci rámu (index vrstvy, offsety), když rám leží hlouběji. */
  readonly strip?: { readonly index: number; readonly lo: number; readonly hi: number };
}

/** Nastavené přetažení: instance > typ > 30 mm (bez ohledu na stěnu); bezrámové okno 0 (rám kryje ostění). */
export function insulationOverlapSetting(model: Model, o: Opening): number {
  const t = o.fill ? model.windowTypes[o.fill.typeId] : undefined;
  if (t?.frameless && t.kind === 'window') return 0;
  return o.fill?.insulationOverlap ?? t?.insulationOverlap ?? DEFAULT_INSULATION_OVERLAP;
}

/** Přetažení u otvoru, nebo null (bez výplně, bez vnější izolace, nulový přesah). */
export function exteriorOverlap(
  model: Model,
  o: Opening,
  layers: readonly FrameLayer[],
  frame: [number, number] | undefined,
  half: number,
): ExteriorOverlap | null {
  const p = fillPlace(model, o);
  if (!p || !frame) return null;
  const ov = Math.min(half, Math.max(0, insulationOverlapSetting(model, o)));
  if (ov <= 0) return null;
  const lo = Math.min(...layers.map((l) => l.lo));
  // Bližší líc: vnější líc soklu může být za lícem pásu s oknem.
  const hi = Math.max(...layers.map((l) => l.hi));
  const dir: -1 | 1 = Math.abs(p.vExt - lo) < Math.abs(p.vExt - hi) ? -1 : 1;
  // Od vnějšího líce k jádru.
  const ordered = [...layers].sort((a, b) => (dir < 0 ? a.lo - b.lo : b.hi - a.hi));
  const outer = ordered.slice(
    0,
    Math.max(
      0,
      ordered.findIndex((l) => l.core),
    ),
  );
  const ins = outer.filter((l) => l.insulation);
  if (!ins.length) return null;
  const inner = ins[ins.length - 1] as FrameLayer;
  const insulation = new Set(ins.map((l) => l.index));
  const firstIns = outer.indexOf(ins[0] as FrameLayer);
  const finishes = new Set(
    outer
      .slice(0, firstIns)
      .filter((l) => l.finish)
      .map((l) => l.index),
  );
  // Pás v ostění: od vnitřní hranice izolace k vnějšímu líci rámu (když rám leží hlouběji).
  const insEdge = dir < 0 ? inner.hi : inner.lo;
  const frameFace = dir < 0 ? frame[0] : frame[1];
  const deeper = dir < 0 ? frameFace > insEdge + 1e-6 : frameFace < insEdge - 1e-6;
  const strip = deeper
    ? { index: inner.index, lo: Math.min(insEdge, frameFace), hi: Math.max(insEdge, frameFace) }
    : undefined;
  return { ov, dir, insulation, finishes, ...(strip ? { strip } : {}) };
}
