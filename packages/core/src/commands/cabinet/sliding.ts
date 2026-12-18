// Posuvné dveře skříně (zadání koordinátora 2026-12-18, cabinet/sliding.ts): zapnout, upravit (počet křídel,
// koleje, překryv, montáž, výplň, nosná kolejnice) a vypnout (null – vrátí čela přihrádek). Jeden krok Zpět.
import {
  SLIDING_CARRIERS,
  SLIDING_FILLS,
  SLIDING_MOUNTS,
  type SlidingCarrier,
  type SlidingFill,
  type SlidingMount,
} from '../../cabinet/types.ts';
import { roleThickness } from '../../cabinet/roles.ts';
import { MAX_LEAVES, MIN_LEAVES, SLIDING_DEFAULTS, slidingProblem } from '../../cabinet/sliding.ts';
import { rebuildCabinet, spacesOf } from '../../cabinet/spaces.ts';
import type { Id } from '../../ids/index.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { corpusOf, GROUP, putCabinet, withRoleMaterial } from './shared.ts';

interface SlidingPatch {
  leaves?: number;
  tracks?: number;
  overlap?: number;
  mount?: SlidingMount;
  fill?: SlidingFill;
  carrier?: SlidingCarrier;
}

export const cabinetSetSliding = defineCommand<{ cabinetId: Id; sliding: SlidingPatch | null }>({
  name: 'cabinet.setSliding',
  label: 'Posuvné dveře skříně',
  description:
    'Posuvné dveře (šatní skříň, vestavěná skříň s posuvnými dveřmi) přes celé čelo skříně: sliding = ' +
    `{leaves ${MIN_LEAVES}–${MAX_LEAVES} křídel (výchozí 2), tracks 2 nebo 3 koleje, overlap překryv křídel ` +
    '(výchozí 30 mm), mount inset mezi boky (kolejnice na dně a pod stropem) / front před korpusem přes ' +
    'boky, fill board deska / mirror zrcadlo / glass sklo v Al rámu, carrier bottom spodní nosná kolejnice ' +
    '/ top závěsné}; uvedené hodnoty změní, ostatní nechá. Přihrádky ztratí vlastní dvířka, zásuvky ' +
    'zůstanou jako vnitřní; vnitřek ustoupí za koleje. sliding null = posuvné dveře zrušit. Výpis kování: ' +
    'kolejnice, vozíky, vodítka (cabinet.parts).',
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
              overlap: S.number('překryv sousedních křídel (mm)', { minimum: 0, maximum: 100 }),
              mount: S.enumOf(SLIDING_MOUNTS, 'inset mezi boky / front před korpusem'),
              fill: S.enumOf(SLIDING_FILLS, 'výplň křídla: deska / zrcadlo / sklo v Al rámu'),
              carrier: S.enumOf(SLIDING_CARRIERS, 'nosná kolejnice dole / nahoře'),
            },
            [],
          ),
        ],
      },
    },
    ['cabinetId', 'sliding'],
  ),
  examples: [{ cabinetId: '<id skříně>', sliding: { leaves: 3, fill: 'mirror' } }],
  run(model, { cabinetId, sliding }, ctx) {
    const c = corpusOf(model, cabinetId);
    if (!c.corpus) fail('invalid', 'Posuvné dveře potřebují skříň z pomůcky korpus');
    if (sliding === null) {
      const { sliding: _old, ...rest } = c;
      return { model: putCabinet(model, rebuildCabinet(rest, c.corpus, spacesOf(c))) };
    }
    const sl = { ...SLIDING_DEFAULTS, ...c.sliding, ...sliding };
    if (sl.tracks !== 2 && sl.tracks !== 3) fail('invalid', 'Posuvné dveře mají 2 nebo 3 koleje');
    const why = slidingProblem(c.corpus, (r) => roleThickness(c.roles, r), sl);
    if (why) fail('invalid', why);
    const got = sl.fill === 'board' ? { model, cabinet: c } : withRoleMaterial(model, c, sl.fill, ctx.newId);
    const next = rebuildCabinet({ ...got.cabinet, sliding: sl }, c.corpus, spacesOf(c));
    return { model: putCabinet(got.model, next) };
  },
});
