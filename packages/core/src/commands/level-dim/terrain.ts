// Výškové kóty terénu v řezu a pohledu jedním příkazem (ČSN 01 3420; Revit Spot Elevation na terénu,
// Archicad Level Dimension): z kót terénu u nároží v půdorysu (kroužek RT / UT) vloží do řezu praporky
// navázané na ně – upravený terén nad čarou, rostlý pod ní (dva praporky se nepřekryjí ani při stejné výšce).
// Co se vkládá (RT, UT, obojí), říká položka kresby `levelDim.terrain` řezu (volba show), nebo parametr `which`.
import type { Id } from '../../ids/index.ts';
import { sectionTerrainMarks, terrainMarkOf } from '../../level-dim/terrain-section.ts';
import { viewLevelLook } from '../../level-dim/look.ts';
import { DEFAULT_TERRAIN_LABELS } from '../../level-dim/terrain.ts';
import type { LevelDimension } from '../../level-dim/types.ts';
import { sectionAnnotationLayer } from '../section/annotation-layer.ts';
import { S } from '../schema.ts';
import { sectionOf } from '../section/section.ts';
import { defineCommand, fail, type CommandResult } from '../types.ts';
import type { Model } from '../../model/types.ts';
import { markZ } from '../../level-dim/rt-source.ts';
import { sectionContent } from '../../section/content.ts';
import type { Section } from '../../section/types.ts';
import { groundZ } from '../../terrain/drawing/ground-z.ts';
import { LEVEL_LEFT } from '../../section/levels.ts';

/**
 * Praporek terénu od rohu ven od budovy (mm na papíře, násobí se měřítkem řezu): vpravo 6 mm, vlevo navíc za
 * značky úrovní podlaží (LEVEL_LEFT), aby se texty nepřekryly.
 */
export const TERRAIN_GAP = 6;

type Which = 'rt' | 'ut' | 'both';

const markValue = (m: Model, id: Id, which: 'rt' | 'ut'): number | null => {
  const d = terrainMarkOf(m, id);
  return d && markZ(m, d, which);
};

/**
 * Bez kót terénu v půdorysu: praporek RT na čáře terénu po obou stranách domu. Hodnota platí v místě hrotu; popis
 * je pod čarou, aby nepřekážel fasádě.
 */
function onGround(m: Model, s: Section, show: Which, newId: () => Id, picked: boolean): CommandResult {
  const house = picked || show === 'ut' || !m.site?.terrain ? null : houseSpan(m, s);
  if (!house) fail('invalid', 'V řezu není vidět žádná kóta terénu z půdorysu (kroužek RT / UT)');
  const gap = TERRAIN_GAP * s.scale;
  const taken = Object.values(m.levelDims).filter((d) => d.sectionId === s.id && d.ref.kind === 'ground');
  const dims = [house[0] - gap, house[1] + gap]
    .filter((u) => groundZ(m, s.id, u) !== null && !taken.some((d) => Math.abs(d.at - u) < gap))
    .map((at): LevelDimension => ({
      ...{ id: newId(), sectionId: s.id, ref: { kind: 'ground' }, at, below: true, absolute: false },
      ...{ annotationLayerId: sectionAnnotationLayer(m, s), locked: false },
    }));
  if (!dims.length) fail('invalid', 'Kóty terénu u domu už ve výkrese jsou, nebo u domu není terén');
  const levelDims = { ...m.levelDims, ...Object.fromEntries(dims.map((d) => [d.id, d])) };
  return { model: { ...m, levelDims }, created: dims.map((d) => d.id) };
}

/** Rozsah stěn domu po výkrese. */
function houseSpan(m: Model, s: Section): [number, number] | null {
  const c = sectionContent(m, s);
  const rows = [...c.cut, ...c.seen].filter((r) => m.elements[r.elementId]?.category === 'wall');
  return rows.length ? [Math.min(...rows.map((r) => r.u0)), Math.max(...rows.map((r) => r.u1))] : null;
}

export const levelDimTerrain = defineCommand<{ sectionId: Id; planLevelDimIds?: Id[]; which?: Which }>({
  name: 'levelDim.terrain',
  label: 'Okótovat terén',
  description:
    'V řezu nebo pohledu (sectionId) vloží výškové kóty terénu z kót terénu u nároží v půdorysu (kroužek ' +
    'RT / UT, planLevelDim.list): planLevelDimIds = jen tyto, jinak všechny, jejichž roh je v řezu vidět ' +
    '(v šířce výkresu, na rovině řezu nebo za ní). which = ut / rt / both (výchozí podle stylu řezu). ' +
    'Upravený terén nad čarou, rostlý pod ní; praporky stojí od rohu ven od budovy (vpravo 6 mm papíru, vlevo ' +
    'za značkami úrovní podlaží) a hýbou se s ním. ' +
    'Hodnota a popisek („UT=-0,150“) jdou za kótou v půdorysu. Bez kót v půdorysu a s terénem v projektu vloží ' +
    'kótu RT na čáru terénu po obou stranách domu (ref ground). Existující kóty se neopakují.',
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
    const show = p.which ?? (viewLevelLook(model.display, s).terrain ?? DEFAULT_TERRAIN_LABELS).show;
    const kinds = (['ut', 'rt'] as const).filter((w) => show === 'both' || show === w);
    if (!marks.length) return onGround(model, s, show, ctx.newId, !!want);
    const has = new Set(
      Object.values(model.levelDims).map((d) =>
        d.sectionId === s.id && d.ref.kind === 'terrainMark' ? `${d.ref.planLevelDimId}:${d.ref.which}` : '',
      ),
    );
    // Na nakreslenou čáru terénu patří praporek hned k rohu; bez ní za značky úrovní podlaží.
    const left = model.site?.terrain ? TERRAIN_GAP : LEVEL_LEFT + TERRAIN_GAP;
    const mid = (Math.min(...marks.map((m) => m.u)) + Math.max(...marks.map((m) => m.u))) / 2;
    const dims: LevelDimension[] = marks.flatMap(({ id, u }) =>
      kinds
        .filter((which) => !has.has(`${id}:${which}`) && markValue(model, id, which) !== null)
        .map((which) => ({
          id: ctx.newId(),
          sectionId: s.id,
          ref: { kind: 'terrainMark' as const, planLevelDimId: id, which },
          at: (u < mid ? -left : TERRAIN_GAP) * s.scale,
          below: which === 'rt',
          absolute: false,
          annotationLayerId: sectionAnnotationLayer(model, s),
          locked: false,
        })),
    );
    if (!dims.length) fail('invalid', 'Kóty terénu v řezu už jsou, nebo kóty v půdorysu nemají hodnotu');
    const levelDims = { ...model.levelDims, ...Object.fromEntries(dims.map((d) => [d.id, d])) };
    return { model: { ...model, levelDims }, created: dims.map((d) => d.id) };
  },
});
