// Úprava střešní části typu okna (windowType.update › roof; Rozhodl Code 49): montáž, výška nad krytinou,
// ostění, lemování, sklon, ovládání, kód a vnitřní obložení (materiál, tloušťka). Vnořené části stačí
// zadat jen změněné.
import type { Model } from '../../model/types.ts';
import {
  ROOF_REVEAL_PLANES,
  type RoofWindowLining,
  type RoofWindowSpec,
  type WindowType,
} from '../../window/types.ts';
import { DEFAULT_LINING } from '../../roof-window/lining-default.ts';
import { S, type JsonSchema } from '../schema.ts';
import { fail } from '../types.ts';

const slope = (d: string) => S.number(d, { minimum: 0, maximum: 90 });
const num = (d: string) => S.number(d, { minimum: 0 });

export const ROOF_PATCH_SCHEMA: JsonSchema = S.object(
  {
    mount: S.enumOf(['standard', 'recessed'], 'montáž: standardní (nad krytinou), zapuštěná (níž)'),
    seat: num('spodní líc rámu pod horním lícem latí při standardní montáži (mm, výchozí 49)'),
    reveal: S.object(
      {
        top: S.enumOf(ROOF_REVEAL_PLANES, 'horní ostění: vodorovně / svisle / kolmo ke střeše'),
        bottom: S.enumOf(ROOF_REVEAL_PLANES, 'dolní ostění: vodorovně / svisle / kolmo ke střeše'),
      },
      [],
    ),
    flashing: S.enumOf(['profiled', 'flat', 'none'], 'lemování: na profilovanou / plochou krytinu, bez'),
    flashingWidth: num('viditelná šíře lemování nad krytinou kolem rámu (mm, výchozí 50)'),
    slopeMin: slope('nejmenší povolený sklon střechy (°)'),
    slopeMax: slope('největší povolený sklon střechy (°)'),
    control: S.enumOf(['top', 'bottom'], 'ovládání: madlo nahoře / klika dole'),
    code: { type: 'string', description: 'rozměrový kód (např. 78/118)' },
    exit: { type: 'boolean', description: 'výlez na střechu (bez kontroly výšek)' },
    lining: S.object(
      {
        materialId: { type: 'string', description: 'id materiálu obložení (prázdné = Sádrokarton)' },
        thickness: num('tloušťka desky obložení (mm), 0 = bez obložení'),
      },
      [],
    ),
  },
  [],
);

export type RoofPatch = Partial<Omit<RoofWindowSpec, 'reveal' | 'lining'>> & {
  reveal?: Partial<RoofWindowSpec['reveal']>;
  lining?: { materialId?: string | null; thickness?: number };
};

/** Střešní část po úpravě; materiál obložení musí v projektu existovat. */
/** Typ se změněnou střešní částí; patch u typu do stěny se odmítne. */
export function roofPatched(model: Model, t: WindowType, p: RoofPatch | undefined): WindowType {
  if (!p) return t;
  if (!t.roof) fail('invalid', `Typ ${t.mark} není střešní okno`);
  return { ...t, roof: specPatched(model, t.roof, p) };
}

function specPatched(model: Model, old: RoofWindowSpec, p: RoofPatch): RoofWindowSpec {
  const { reveal, lining, ...rest } = p;
  const base = old.lining ?? DEFAULT_LINING;
  const materialId = lining?.materialId === undefined ? base.materialId : lining.materialId || null;
  if (materialId && !model.materials[materialId]) fail('not-found', `Materiál ${materialId} neexistuje`);
  const next: RoofWindowLining = { ...base, ...lining, materialId };
  const low = rest.slopeMin ?? old.slopeMin;
  const high = rest.slopeMax ?? old.slopeMax;
  if (low > high) fail('invalid', `Nejmenší sklon ${low}° nesmí být větší než největší ${high}°`);
  return { ...old, ...rest, reveal: { ...old.reveal, ...reveal }, lining: next };
}
