// Společné části příkazů vikýře: kontrola nastavení, vyhledání vikýře, okna do čela.
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { dormerPart } from '../../dormer/generate.ts';
import { DORMER_LIMITS, type Dormer, type DormerSettings } from '../../dormer/types.ts';
import { wallTypeThickness } from '../../dormer/geometry.ts';
import { pathLength } from '../../geometry/index.ts';
import { wallBaseLift } from '../../opening/geometry.ts';
import { S, type JsonSchema } from '../schema.ts';
import { CommandFailure, fail, type CommandContext } from '../types.ts';
import { windowPlace } from '../window/fill.ts';
import { resolveType } from '../window/shared.ts';

export const dormerOfId = (m: Model, id: Id): Dormer =>
  m.dormers?.[id] ?? fail('not-found', `Vikýř ${id} neexistuje`);

export const DORMER_IDS: JsonSchema = { type: 'array', items: S.id, minItems: 1 };

/** Nastavení v mezích, typy v projektu. */
export function checkSettings(m: Model, s: DormerSettings): DormerSettings {
  if (s.front !== 'roof' && s.front !== 'facade') fail('invalid', 'front musí být roof nebo facade');
  if (s.roofTo !== 'ridge' && s.roofTo !== 'slope') fail('invalid', 'roofTo musí být ridge nebo slope');
  if (s.eave !== 'roof' && s.eave !== 'hollow') fail('invalid', 'eave musí být roof nebo hollow');
  if (s.eaveMaterialId && !m.materials[s.eaveMaterialId]) fail('invalid', 'Materiál okapu neexistuje');
  for (const [key, [lo, hi]] of Object.entries(DORMER_LIMITS)) {
    const v = s[key as keyof typeof DORMER_LIMITS];
    if (!Number.isFinite(v) || v < lo || v > hi) fail('invalid', `${key} musí být ${lo}–${hi}`);
  }
  if (s.front === 'roof' && s.eaveDistance < 0)
    fail('invalid', `eaveDistance u čela na střeše musí být 0–${DORMER_LIMITS.eaveDistance[1]}`);
  if (!m.dormerTypes?.[s.typeId]) fail('not-found', `Typ vikýře ${s.typeId} neexistuje`);
  return s;
}

export interface DormerWindow {
  template?: string;
  typeId?: Id;
  /** Počet oken v čele (rovnoměrně, výchozí 1). */
  count?: number;
  /** Parapet nad spodkem čela (mm); chybí = nad střechou na vnitřním líci čela + 50. */
  sill?: number;
}

export const WINDOW_SCHEMA: JsonSchema = S.object(
  {
    template: {
      type: 'string',
      description: 'šablona okna (výchozí u čela v líci fasády okno-francouzske, jinak okno-2k)',
    },
    typeId: S.id,
    count: { type: 'integer', minimum: 1, maximum: 40, description: 'počet oken v čele' },
    sill: S.number('parapet nad spodkem čela (mm)', { minimum: 0 }),
  },
  [],
);

/**
 * Okna do čelní stěny (window.place): rovnoměrně po šířce, parapet nad horním líci hlavní střechy na
 * vnitřním líci čela. Okno, které se do čela nevejde, se nevloží (vikýř zůstane bez něj) a příkaz to
 * řekne hláškou (nález 23-3).
 */
export function placeWindows(
  m: Model,
  d: Dormer,
  w: DormerWindow,
  ctx: CommandContext,
): { model: Model; ids: Id[]; notes: string[] } {
  const front = dormerPart(m, d, 'front');
  if (!front || front.category !== 'wall') return { model: m, ids: [], notes: [] };
  const roof = m.elements[d.roofId];
  const slope = roof?.category === 'roof' ? (roof.edges[d.edge]?.slope ?? 45) : 45;
  const tw = wallTypeThickness(m, front.typeId);
  const facade = d.settings.front === 'facade';
  const sill = w.sill ?? (facade ? 0 : Math.ceil((tw * Math.tan((slope * Math.PI) / 180) + 50) / 10) * 10);
  const count = w.count ?? 1;
  const len = pathLength(front.path);
  let model = m;
  const ids: Id[] = [];
  const why: string[] = [];
  for (let i = 0; i < count; i++) {
    const center = (len * (i + 0.5)) / count;
    try {
      const type = w.typeId
        ? { typeId: w.typeId }
        : { template: w.template ?? (facade ? 'okno-francouzske' : 'okno-2k') };
      const width = resolveType(model, type, ctx.newId).type.width;
      const r = windowPlace.run(
        model,
        { wallId: front.id, ...type, offset: center - width / 2, sill: sill + wallBaseLift(model, front) },
        ctx,
      );
      model = r.model;
      ids.push(...(r.created ?? []));
    } catch (e) {
      if (!(e instanceof CommandFailure)) throw e;
      why.push(e.message);
    }
  }
  const what = count === 1 ? 'Okno' : `Oken ${why.length} z ${count}`;
  const notes = why.length ? [`${what} se do čela vikýře nevložilo: ${why[0]}`] : [];
  return { model, ids, notes };
}
