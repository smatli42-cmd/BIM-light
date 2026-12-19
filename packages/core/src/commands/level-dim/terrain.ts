// Výškové kóty terénu v řezu a pohledu jedním příkazem (ČSN 01 3420; Revit Spot Elevation na terénu,
// Archicad Level Dimension): z kót terénu u nároží v půdorysu (kroužek RT / UT) vloží do řezu praporky
// navázané na ně – upravený terén nad čarou, rostlý pod ní (dva praporky se nepřekryjí ani při stejné výšce).
// Co se vkládá (RT, UT, obojí), říká styl řezu (`terrainLabels.show`), nebo parametr `which`.
import type { Id } from '../../ids/index.ts';
import { sectionTerrainMarks, terrainMarkOf } from '../../level-dim/terrain-section.ts';
import { DEFAULT_TERRAIN_LABELS } from '../../level-dim/terrain.ts';
import type { LevelDimension } from '../../level-dim/types.ts';
import { SECTION_LAYER } from '../../style/presets/defaults.ts';
import { styleOfView } from '../../view/effective.ts';
import { S } from '../schema.ts';
import { sectionOf } from '../section/section.ts';
import { defineCommand, fail } from '../types.ts';
import { LEVEL_LEFT } from '../../section/levels.ts';

/**
 * Praporek terénu od rohu ven od budovy (mm na papíře, násobí se měřítkem řezu): 6 mm a na straně se značkami
 * úrovní podlaží navíc za ně (LEVEL_LEFT, styl `storeyLevelEnds`), aby se texty nepřekryly.
 */
export const TERRAIN_GAP = 6;

type Which = 'rt' | 'ut' | 'both';

export const levelDimTerrain = defineCommand<{ sectionId: Id; planLevelDimIds?: Id[]; which?: Which }>({
  name: 'levelDim.terrain',
  label: 'Okótovat terén',
  description:
    'V řezu nebo pohledu (sectionId) vloží výškové kóty terénu z kót terénu u nároží v půdorysu (kroužek ' +
    'RT / UT, planLevelDim.list): planLevelDimIds = jen tyto, jinak všechny, jejichž roh je v řezu vidět ' +
    '(v šířce výkresu, na rovině řezu nebo za ní). which = ut / rt / both (výchozí podle stylu řezu). ' +
    'Upravený terén nad čarou, rostlý pod ní; praporky stojí od rohu ven od budovy (vpravo 6 mm papíru, vlevo ' +
    'za značkami úrovní podlaží) a hýbou se s ním. ' +
    'Hodnota a popisek („UT=-0,150“) jdou za kótou v půdorysu. Existující kóty se neopakují.',
  group: 'Řezy a pohledy',
  params: S.object(
    {
      sectionId: S.id,
      planLevelDimIds: { type: 'array', items: S.id, minItems: 1 },
      which: S.enumOf(['rt', 'ut', 'both'], 'co vložit (výchozí podle stylu)'),
    },
    ['sectionId'],
  ),
  run(model, p, ctx) {
    const s = sectionOf(model, p.sectionId);
    const want = p.planLevelDimIds && new Set(p.planLevelDimIds);
    const marks = sectionTerrainMarks(model, s).filter((x) => !want || want.has(x.id));
    if (!marks.length) fail('invalid', 'V řezu není vidět žádná kóta terénu z půdorysu (kroužek RT / UT)');
    const show = p.which ?? (styleOfView(model.display, s).terrainLabels ?? DEFAULT_TERRAIN_LABELS).show;
    const kinds = (['ut', 'rt'] as const).filter((w) => show === 'both' || show === w);
    const has = new Set(
      Object.values(model.levelDims).map((d) =>
        d.sectionId === s.id && d.ref.kind === 'terrainMark' ? `${d.ref.planLevelDimId}:${d.ref.which}` : '',
      ),
    );
    const ends = styleOfView(model.display, s).storeyLevelEnds ?? 'both';
    const outL = -(LEVEL_LEFT * (ends === 'right' ? 0 : 1) + TERRAIN_GAP);
    const outR = LEVEL_LEFT * (ends === 'left' ? 0 : 1) + TERRAIN_GAP;
    const mid = (Math.min(...marks.map((m) => m.u)) + Math.max(...marks.map((m) => m.u))) / 2;
    const dims: LevelDimension[] = marks.flatMap(({ id, u }) =>
      kinds
        .filter((which) => !has.has(`${id}:${which}`) && terrainMarkOf(model, id)?.[which] != null)
        .map((which) => ({
          id: ctx.newId(),
          sectionId: s.id,
          ref: { kind: 'terrainMark' as const, planLevelDimId: id, which },
          at: (u < mid ? outL : outR) * s.scale,
          below: which === 'rt',
          absolute: false,
          annotationLayerId: SECTION_LAYER.id,
          locked: false,
        })),
    );
    if (!dims.length) fail('invalid', 'Kóty terénu v řezu už jsou, nebo kóty v půdorysu nemají hodnotu');
    const levelDims = { ...model.levelDims, ...Object.fromEntries(dims.map((d) => [d.id, d])) };
    return { model: { ...model, levelDims }, created: dims.map((d) => d.id) };
  },
});
