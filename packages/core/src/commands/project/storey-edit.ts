// Úprava a smazání podlaží (základ 12, plán stěn Z3). Podlaží jsou naskládaná na sebe jako v Archicadu:
// změna konstrukční výšky posune všechna podlaží nad ním, změna úrovně posune podlaží i ta nad ním
// a podlaží pod ním změní výšku. Výšky prvků se počítají z podlaží, takže se přepočítají samy.
import type { Id } from '../../ids/index.ts';
import { storeyStack } from '../../model/storeys.ts';
import type { Model, Storey } from '../../model/types.ts';
import { omitIds, putView } from '../../model/update.ts';
import { renameStorey, renumberStoreys } from '../../model/storey-names.ts';
import { removeStorey } from '../../model/storey-stack.ts';
import { reachingItems, storeyUse, withoutStoreyRefs } from '../../model/storey-use.ts';
import { storeyOf } from '../lookup.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import { groundStorey } from '../site-plan/create.ts';
import { relevelStorey } from './storey-keep.ts';

const EPS = 0.001;

/** Nová podlaží budovy po změně úrovně nebo výšky jednoho z nich. */
function restack(model: Model, s: Storey, elevation: number, height: number): Storey[] {
  const { stack, index } = storeyStack(model, s.id);
  const dElev = elevation - s.elevation;
  const shiftAbove = dElev + (height - s.height);
  const below = stack[index - 1];
  if (below && !(elevation > below.elevation)) fail('invalid', `Úroveň musí být nad podlažím ${below.name}`);
  const out: Storey[] = [{ ...s, elevation, height }];
  for (const above of stack.slice(index + 1)) out.push({ ...above, elevation: above.elevation + shiftAbove });
  if (below && dElev !== 0 && Math.abs(below.elevation + below.height - s.elevation) < EPS) {
    out.push({ ...below, height: below.height + dElev });
  }
  return out;
}

/**
 * Podzemní podlaží drží strop: ±0,000 a vše nad ním stojí, mění se podlaha a podlaží pod ním se posunou s ní (budova
 * roste od ±0,000 dolů jako při vložení, vzor Archicad; zkušební stavby 6-1). null = nadzemní, platí `restack`.
 */
function restackBelow(model: Model, s: Storey, p: { elevation?: number; height?: number }): Storey[] | null {
  const top = s.elevation + s.height;
  if (top > EPS || (p.elevation !== undefined && p.height !== undefined)) return null;
  const elevation = p.elevation ?? top - (p.height ?? s.height);
  if (elevation >= top) return null;
  const { stack, index } = storeyStack(model, s.id);
  const shift = elevation - s.elevation;
  return [
    { ...s, elevation, height: top - elevation },
    ...stack.slice(0, index).map((x) => ({ ...x, elevation: x.elevation + shift })),
  ];
}

export const storeyUpdate = defineCommand<{
  storeyId: Id;
  name?: string;
  elevation?: number;
  height?: number;
  keepElements?: boolean;
}>({
  name: 'storey.update',
  label: 'Upravit podlaží',
  description:
    'Změní název (přejmenuje i pracovní okna podlaží; ručně daný název se pak už nepřečísluje), úroveň (mm ' +
    'nad ±0,000) nebo konstrukční výšku podlaží. Podlaží nad ním se posunou (jako Archicad); ' +
    'u podzemního podlaží ±0,000 stojí a posune se podlaha a podlaží pod ním; výšky stěn ' +
    'vázaných na podlaží se přepočítají samy. keepElements s elevation = oprava špatně založené úrovně ' +
    '(krov na podlaží ve výšce 0): ostatní podlaží stojí a stěny, desky, střechy, krov, vikýře i schodiště ' +
    'zůstanou ve skutečné výšce, jen se přepočte jejich výška nad podlažím; podlaží s místnostmi nebo ' +
    'vybavením odmítne.',
  group: 'Projekt',
  params: S.object(
    {
      storeyId: S.id,
      name: { type: 'string' },
      elevation: S.number('mm'),
      height: S.number('mm', { exclusiveMinimum: 0 }),
      keepElements: {
        type: 'boolean',
        description: 'konstrukce zůstanou ve skutečné výšce (jen s elevation)',
      },
    },
    ['storeyId'],
  ),
  run(model, p, ctx) {
    const s = storeyOf(model, p.storeyId);
    const name = p.name?.trim();
    if (p.name !== undefined && !name) fail('invalid', 'Název podlaží nesmí být prázdný');
    const m = name ? renameStorey(model, s.id, name) : model;
    if (p.elevation === undefined && p.height === undefined) return { model: m };
    if (p.keepElements && p.elevation !== undefined) {
      const kept = relevelStorey(m, m.storeys[s.id] ?? s, p.elevation, p.height, ctx.newId);
      return { model: renumberStoreys(kept, s.buildingId) };
    }
    const changed =
      restackBelow(m, m.storeys[s.id] ?? s, p) ??
      restack(m, m.storeys[s.id] ?? s, p.elevation ?? s.elevation, p.height ?? s.height);
    const storeys = { ...m.storeys };
    for (const st of changed) storeys[st.id] = st;
    // Podlaží může přejít přes ±0,000 (z 1.NP na 1.PP): automatické názvy se přečíslují.
    return { model: renumberStoreys({ ...m, storeys }, s.buildingId) };
  },
});

/**
 * Proč podlaží nejde smazat, nebo null. Prvky, které k němu jen sahají vrškem z nižšího podlaží, na jeho
 * půdorysu nejsou – hláška je proto říká zvlášť a radí, co s nimi (zkušební stavby 1-4).
 */
function deleteProblem(model: Model, s: Storey): string | null {
  const dep = storeyUse(model, s.id);
  const below = reachingItems(model, s.id);
  const own = dep.elements - below;
  const parts = [
    ...(own + dep.dimensions > 0
      ? [`Na podlaží ${s.name} je ${own} prvků a ${dep.dimensions} kót; nejdřív je smažte nebo přesuňte`]
      : []),
    ...(below > 0
      ? [
          `K podlaží ${s.name} sahá vršek ${below} prvků z nižšího podlaží (stěny, schodiště); vyberte je tam ` +
            'a změňte jim vršek na „Nepřipojeno (pevná výška)“',
        ]
      : []),
  ];
  return parts.length ? `${parts.join('. ')}.` : null;
}

export const storeyDelete = defineCommand<{ storeyId: Id }>({
  name: 'storey.delete',
  label: 'Smazat podlaží',
  description:
    'Smaže prázdné podlaží i s jeho pohledy; nad ±0,000 sjedou podlaží nad ním o jeho výšku dolů, pod ' +
    '±0,000 vyjedou podlaží pod ním nahoru, automatické názvy (1.NP, 1.PP) se přečíslují. Leží-li na něm ' +
    'prvky (i schodiště, zábradlí, otvor v desce, skupina) nebo kóty a značky (nebo jím prochází stěna či ' +
    'schodiště vázané vrškem), příkaz se odmítne a řekne kolik jich je. 3D pohledy a výkazy podlaží vypustí ' +
    'ze svého výběru, výškové kóty na jeho úroveň zaniknou. Poslední podlaží smazat nejde.',
  group: 'Projekt',
  params: S.object({ storeyId: S.id }, ['storeyId']),
  run(model, p) {
    const s = storeyOf(model, p.storeyId);
    if (Object.keys(model.storeys).length <= 1) fail('invalid', 'Projekt musí mít aspoň jedno podlaží');
    const problem = deleteProblem(model, s);
    if (problem) fail('invalid', problem);
    const views = Object.values(model.views)
      .filter((v) => v.storeyId === s.id && v.kind !== 'site')
      .map((v) => v.id);
    const left = removeStorey(withoutStoreyRefs({ ...model, views: omitIds(model.views, views) }, s.id), s);
    // Situace patří stavbě: přejde na jiné podlaží, práce s čísly parcel se neztratí.
    const sites = Object.values(left.views).filter((v) => v.kind === 'site' && v.storeyId === s.id);
    const m = sites.reduce((acc, v) => putView(acc, { ...v, storeyId: groundStorey(acc) }), left);
    return { model: renumberStoreys(m, s.buildingId) };
  },
});
