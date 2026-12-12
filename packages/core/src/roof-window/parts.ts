// Díly střešního okna podle skutečnosti (pokyn uživatele 2026-12-12, Rozhodl Code 49; měřítko z řezu
// technického listu kyvného okna 78/118): dřevěný rám 45 × 130 mm, křídlo 45 mm, izolační sklo 26 mm lícem
// v úrovni horního líce rámu, hliníkové krycí profily 17 mm nad rámem s lemem 47 mm dolů po boku rámu,
// lemování na krytině (boční pásy, spodní zástěra, horní díl) a límec mezi krytinou a krycím profilem.
// Souřadnice okna: x po šířce rámu, z po spádnici od spodní hrany rámu, v = hloubka pod horním lícem rámu
// (záporná = nad rámem). Jen výpočet.
import type { Vec2 } from '../geometry/index.ts';
import { FILL_COLORS, GLASS_OPACITY, type FillBody, type FillPrism } from '../window/prisms.ts';
import { rectPolygon } from '../window/shape.ts';

/** Krycí profily: výška nad horním lícem rámu, lem po boku rámu dolů, přesah přes rám ven (mm). */
export const COVER_HEIGHT = 17;
export const COVER_SKIRT = 47;
const COVER_OUT = 3;
/** Křídlo: hloubka profilu, mezera k rámu; sklo: tloušťka, zasunutí pod krycí profil křídla (mm). */
const SASH_DEPTH = 92;
const SASH_GAP = 2;
const GLASS = 26;
const GLASS_IN = 10;
/** Lemování: tloušťka plechu, límec u rámu, dosah na krytinu (bok, spodní zástěra, nahoře; mm). */
const SHEET = 3;
/** Plech lemování nad krytinou (mm) – ne v rovině krytiny, jinak se ve 3D střídají v pruzích. */
const LIFT = 1;
const COLLAR = 12;
const REACH = { profiled: { side: 120, bottom: 200, top: 150 }, flat: { side: 90, bottom: 90, top: 150 } };
/** Barva hliníkových krycích profilů a lemování (šedá antracit). */
export const COVER_COLOR = '#555a5e';

const rect = (x0: number, z0: number, x1: number, z1: number): Vec2[] => rectPolygon({ x0, z0, x1, z1 });
const inset = (w: number, h: number, d: number) => rect(d, d, w - d, h - d);

const part = (
  role: FillPrism['role'],
  color: string,
  outer: Vec2[],
  inner: Vec2[] | null,
  v0: number,
  v1: number,
  opacity = 1,
): FillPrism => ({ role, color, opacity, outer, ...(inner ? { inner } : {}), v0, v1 });

/** Rám, křídlo, sklo a krycí profily (bez lemování). */
export function windowBodyParts(body: FillBody): FillPrism[] {
  const t = body.type;
  const [W, H] = [body.width, body.height];
  const fw = t.frame.width;
  const sw = t.frame.sash;
  const wood = t.frame.color;
  const glassAt = fw + sw - GLASS_IN;
  return [
    part('frame', wood, inset(W, H, 0), inset(W, H, fw), 0, t.frame.depth),
    part('sash', wood, inset(W, H, fw + SASH_GAP), inset(W, H, fw + sw), 0, SASH_DEPTH),
    part('glass', FILL_COLORS.glass, inset(W, H, glassAt), null, 0, GLASS, GLASS_OPACITY),
    // Krycí profily rámu a křídla nad horním lícem (přesah přes okraj skla) a lem po boku rámu.
    part('cover', COVER_COLOR, inset(W, H, -COVER_OUT), inset(W, H, glassAt + GLASS_IN), -COVER_HEIGHT, 0),
    part('cover', COVER_COLOR, inset(W, H, -COVER_OUT), inset(W, H, 0), 0, COVER_SKIRT),
  ];
}

/**
 * Lemování na krytině (role „sill“ – položka stylu roofWindow.flashing): límec kolem rámu od krytiny po lem
 * krycího profilu a plech na krytině. `vTiles` = hloubka horního líce krytiny pod horním lícem rámu.
 */
export function flashingParts(body: FillBody, vTiles: number): FillPrism[] {
  const kind = body.type.roof?.flashing ?? 'profiled';
  if (kind === 'none') return [];
  const [W, H] = [body.width, body.height];
  const r = REACH[kind];
  const c = COVER_OUT + COLLAR;
  const color = COVER_COLOR;
  const out: FillPrism[] = [];
  const vt = vTiles - LIFT;
  const top = Math.min(COVER_SKIRT - 10, vt - SHEET);
  if (vt - top > 1) out.push(part('sill', color, inset(W, H, -c), inset(W, H, -COVER_OUT), top, vt));
  out.push(
    part('sill', color, rect(-r.side, -r.bottom, W + r.side, H + r.top), inset(W, H, -c), vt - SHEET, vt),
  );
  return out;
}
