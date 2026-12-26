// Posuvné dveře skříně (docs/navrh-posuvne-dvere.md): zapnout, upravit (počet křídel, koleje, kování, výplň, míry)
// a vypnout (null – vrátí čela přihrádek). Jeden krok Zpět.
import { slidingClashes } from '../../appliance/sliding-clash.ts';
import { SLIDING_SYSTEMS, slidingSpec } from '../../cabinet/sliding-systems.ts';
import {
  SLIDING_CARRIERS,
  SLIDING_FILLS,
  SLIDING_MEASURE_KEYS,
  SLIDING_SYSTEM_KEYS,
  type CorpusParams,
  type SlidingCarrier,
  type SlidingDoors,
  type SlidingFill,
  type SlidingManual,
  type SlidingSystem,
} from '../../cabinet/types.ts';
import { roleThickness } from '../../cabinet/roles.ts';
import { slidingProblem } from '../../cabinet/sliding-check.ts';
import { MAX_LEAVES, MIN_LEAVES, slidingDefaults } from '../../cabinet/sliding.ts';
import { rebuildCabinet, spacesOf } from '../../cabinet/spaces.ts';
import type { Id } from '../../ids/index.ts';
import { S, type JsonSchema } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { corpusOf, GROUP, putCabinet, withRoleMaterial } from './shared.ts';

type SlidingPatch = {
  leaves?: number;
  tracks?: number;
  overlap?: number;
  system?: SlidingSystem;
  fill?: SlidingFill;
  carrier?: SlidingCarrier | null;
} & { [K in keyof SlidingManual]?: number | null };

/** Kování k výplni a výplň ke kování, když je zadané jen jedno. */
function paired(was: SlidingDoors, p: SlidingPatch): Pick<SlidingDoors, 'system' | 'fill'> {
  const system = p.system ?? was.system;
  const fill = p.fill ?? was.fill;
  if (p.system && !p.fill) {
    if (system === 'frame' && fill === 'board') return { system, fill: 'mirror' };
    if (system === 'board') return { system, fill: 'board' };
  }
  if (p.fill && !p.system) {
    if (system === 'board' && fill !== 'board') return { system: 'frame', fill };
    if (system === 'frame' && fill === 'board') return { system: 'board', fill };
  }
  return { system, fill };
}

/**
 * Dveře po změně: null u míry a nosné kolejnice vrátí hodnotu podle kování. Jiné kování začíná se svými mírami –
 * ruční hodnoty dosavadního by k němu nepatřily.
 */
export function patchSliding(
  p: CorpusParams,
  now: SlidingDoors | undefined,
  patch: SlidingPatch,
): SlidingDoors {
  const was = now ?? slidingDefaults(p);
  const pair = paired(was, patch);
  const fresh = pair.system !== was.system;
  const out: Record<string, unknown> = {
    leaves: patch.leaves ?? was.leaves,
    tracks: patch.tracks ?? (fresh && slidingSpec(pair).mount === 'front' ? 2 : was.tracks),
    overlap: patch.overlap ?? was.overlap,
    ...pair,
  };
  for (const k of ['carrier', ...SLIDING_MEASURE_KEYS] as const) {
    const v = patch[k] === undefined ? (fresh ? null : was[k]) : patch[k];
    if (v !== undefined && v !== null) out[k] = v;
  }
  return out as unknown as SlidingDoors;
}

const measure = (what: string, minimum: number, maximum: number): JsonSchema => ({
  oneOf: [{ type: 'number', minimum, maximum }, { type: 'null' }],
  description: `${what} (mm); null = podle kování`,
});

const SYSTEM_DOC = SLIDING_SYSTEM_KEYS.map((k) => `${k} = ${SLIDING_SYSTEMS[k].name}`).join(', ');

export const cabinetSetSliding = defineCommand<{ cabinetId: Id; sliding: SlidingPatch | null }>({
  name: 'cabinet.setSliding',
  label: 'Posuvné dveře skříně',
  description:
    'Posuvné dveře (šatní skříň, vestavěná skříň s posuvnými dveřmi, malá skříňka) přes celé čelo skříně: sliding = ' +
    `{leaves ${MIN_LEAVES}–${MAX_LEAVES} křídel (výchozí 2), tracks 2 nebo 3 koleje (3 jen mezi boky), overlap ` +
    `překrytí křídel na šířku (výchozí 30 mm), system kování (${SYSTEM_DOC}; výchozí podle výšky skříně), fill ` +
    'board deska / mirror zrcadlo / glass sklo v Al rámu}. Míry, které jinak plynou z kování: gap mezera mezi ' +
    'křídly v hloubce (neplést s overlap), setback odsazení od čela skříně (mezi boky od přední hrany boku ' +
    'dovnitř, před korpusem mezera mezi korpusem a zadním křídlem), topRailWidth, topRailHeight, ' +
    'bottomRailWidth, bottomRailHeight šířka a výška kolejnice; null = zpět podle kování. Uvedené hodnoty ' +
    'změní, ostatní nechá; jiné kování začne se svými mírami. Dveře před korpusem potřebují pod dnem sokl ' +
    'aspoň 60 mm (malá skříňka 30) nebo zavěšenou skříň. Přihrádky ztratí vlastní dvířka, zásuvky zůstanou jako ' +
    'vnitřní; vnitřek ustoupí za dveře. sliding null = posuvné dveře zrušit. Použité míry a výpis kování vrací ' +
    'cabinet.parts.',
  group: GROUP,
  params: S.object(
    {
      cabinetId: S.id,
      sliding: {
        description: 'nastavení posuvných dveří, null = zrušit',
        oneOf: [
          { type: 'null' },
          S.object(
            {
              leaves: S.number('počet křídel', { minimum: MIN_LEAVES, maximum: MAX_LEAVES }),
              tracks: S.number('počet kolejí (2 nebo 3)', { minimum: 2, maximum: 3 }),
              overlap: S.number('překrytí sousedních křídel na šířku (mm)', { minimum: 0, maximum: 100 }),
              system: S.enumOf(SLIDING_SYSTEM_KEYS, SYSTEM_DOC),
              fill: S.enumOf(SLIDING_FILLS, 'výplň křídla: deska / zrcadlo / sklo v Al rámu'),
              carrier: {
                oneOf: [{ type: 'string', enum: [...SLIDING_CARRIERS] }, { type: 'null' }],
                description: 'nosná kolejnice dole / nahoře; null = podle kování',
              },
              gap: measure('mezera mezi křídly v hloubce', 0, 100),
              setback: measure('odsazení od čela skříně', 0, 300),
              topRailWidth: measure('šířka horní kolejnice zepředu dozadu', 3, 300),
              topRailHeight: measure('výška horní kolejnice, u zapuštěné hloubka drážky', 3, 150),
              bottomRailWidth: measure('šířka dolní kolejnice zepředu dozadu', 3, 300),
              bottomRailHeight: measure('výška dolní kolejnice, u zapuštěné hloubka drážky', 3, 100),
            },
            [],
          ),
        ],
      },
    },
    ['cabinetId', 'sliding'],
  ),
  examples: [
    { cabinetId: '<id skříně>', sliding: { leaves: 3, fill: 'mirror' } },
    { cabinetId: '<id skříně>', sliding: { system: 'front', gap: 10, setback: 8 } },
  ],
  run(model, { cabinetId, sliding }, ctx) {
    const c = corpusOf(model, cabinetId);
    if (!c.corpus) fail('invalid', 'Posuvné dveře potřebují skříň z pomůcky korpus');
    if (sliding === null) {
      const { sliding: _old, ...rest } = c;
      return { model: putCabinet(model, rebuildCabinet(rest, c.corpus, spacesOf(c))) };
    }
    const sl = patchSliding(c.corpus, c.sliding, sliding);
    const why = slidingProblem(c.corpus, (r) => roleThickness(c.roles, r), sl, c.elevation);
    if (why) fail('invalid', why);
    const got = sl.fill === 'board' ? { model, cabinet: c } : withRoleMaterial(model, c, sl.fill, ctx.newId);
    const next = rebuildCabinet({ ...got.cabinet, sliding: sl }, c.corpus, spacesOf(c));
    const out = putCabinet(got.model, next);
    // Spotřebič, do kterého by křídla narazila, zůstane na místě a příkaz to řekne.
    const notes = slidingClashes(out, next);
    return { model: out, ...(notes.length && { notes }) };
  },
});
