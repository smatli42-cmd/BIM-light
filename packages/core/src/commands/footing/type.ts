// Příkazy typů základů (návrh kap. 7): nový typ z knihovny nebo z jiného typu a úprava
// částí. Kopie, smazání a vyčištění jsou v type-manage.ts.
import {
  FOOTING_AXES,
  type FootingPart,
  type FootingType,
  type FootingTypeTop,
  type FootingWidth,
} from '../../footing/types.ts';
import type { Id, IdGenerator } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail } from '../types.ts';
import {
  checkDepth,
  ensureFootingType,
  footingTypeOf,
  GROUP,
  putFootings,
  putFootingType,
  TYPE_SCHEMA,
} from './shared.ts';
import { copied, usedBy } from './type-copy.ts';
import { EXTRA_FIELDS, withExtras, type Extras } from './type-extras.ts';

const MM = { minimum: 0, maximum: 10000 };
const WIDTH = {
  oneOf: [
    S.object(
      {
        from: S.enumOf(['host'], 'podle nosné vrstvy stěny'),
        left: S.number('přesah ven (mm)', { minimum: -5000, maximum: 5000 }),
        right: S.number('přesah dovnitř (mm)', { minimum: -5000, maximum: 5000 }),
        min: S.number('nejméně (mm)', MM),
      },
      ['from', 'left', 'right', 'min'],
    ),
    S.object({ fixed: S.number('pevná šířka (mm)', { minimum: 1, maximum: 10000 }) }, ['fixed']),
  ],
  description: 'šířka: {from: host, left, right, min}, nebo {fixed}',
};
const PART = S.object(
  {
    id: { type: 'string', description: 'id části při úpravě; chybí = nová část' },
    name: { type: 'string', description: 'název části' },
    materialId: S.id,
    profile: S.enumOf(
      ['rect', 'step', 'taper'],
      'rect = obdélník, step = horní polovina užší (topWidth), taper = zkosený: dole width, nahoře topWidth, ' +
        'zkosení vysoké taperHeight a pod ním svislá část (zbytek výšky)',
    ),
    width: WIDTH,
    topWidth: WIDTH,
    length: S.number('patka: délka (mm); chybí = čtverec', { minimum: 1, maximum: 10000 }),
    topLength: S.number('stupňovitá a zkosená patka: délka nahoře (mm)', { minimum: 1, maximum: 10000 }),
    taperHeight: S.number('zkosený tvar: výška zkosení (mm)', { minimum: 1, maximum: 10000 }),
    height: {
      oneOf: [S.number('výška (mm)', { minimum: 1, maximum: 10000 }), { type: 'string', enum: ['rest'] }],
      description: 'výška, nebo rest = zbytek po ostatních částech',
    },
    module: S.number('modul výšky zbytku (tvárnice, mm)', { minimum: 1, maximum: 5000 }),
    formwork: { type: 'boolean', description: 'ztracené bednění (vykazuje se v m²)' },
  },
  ['name', 'materialId', 'width', 'height'],
);

type PartInput = Omit<FootingPart, 'id' | 'profile'> & { id?: Id; profile?: FootingPart['profile'] };
export interface Fields extends Extras {
  name?: string;
  mark?: string;
  parts?: PartInput[];
  axis?: FootingType['axis'];
  endExtension?: number;
  stepOverlap?: number;
  concreteClass?: string;
  pour?: FootingType['pour'];
  top?: FootingTypeTop;
}

export const FIELDS = {
  name: { type: 'string' as const, description: 'název typu' },
  mark: { type: 'string' as const, description: 'značka (Z1…)' },
  parts: { type: 'array' as const, minItems: 1, items: PART, description: 'části shora dolů' },
  axis: S.enumOf([...FOOTING_AXES], 'osa pasu vůči nosné vrstvě stěny'),
  endExtension: S.number('přesah volného konce za stěnu (mm)', MM),
  stepOverlap: S.number('překrytí betonu v odskoku základové spáry (mm)', MM),
  concreteClass: { type: 'string' as const, description: 'třída betonu, např. C16/20 – XC2' },
  pour: S.enumOf(['formwork', 'pit'], 'betonáž do bednění (výkop + 600 mm), nebo do výkopu (pit)'),
  top: S.enumOf(['slab', 'host'], 'výchozí horní líc: slab = pod deskou, host = spodek stěny'),
  ...EXTRA_FIELDS,
};

const widthOk = (w: FootingWidth) => ('fixed' in w ? w.fixed > 0 : w.min > 0 || w.left + w.right > -100);

/** Délku má jen patka a její šířka je pevná (nemá nosnou vrstvu, podle které by se řídila). */
function checkPlan(shape: FootingType['shape'], p: PartInput): void {
  if (shape !== 'pad' && (p.length ?? p.topLength) !== undefined)
    fail('invalid', `Část „${p.name}“ pasu délku nemá, tu dává stěna nebo čára`);
  if (shape === 'pad' && !('fixed' in p.width && (!p.topWidth || 'fixed' in p.topWidth)))
    fail('invalid', `Část „${p.name}“ patky potřebuje pevnou šířku {fixed}`);
}

/** Je nahoře širší? Pevná šířka proti šířce podle stěny se porovná s nejmenší šířkou, tu má typ jistou. */
function widerTop(top: FootingWidth, width: FootingWidth): boolean {
  if ('fixed' in top || 'fixed' in width) {
    const least = (w: FootingWidth) => ('fixed' in w ? w.fixed : w.min);
    return least(top) > least(width);
  }
  return top.left > width.left || top.right > width.right || top.min > width.min;
}

/** Je patka nahoře delší? Bez zadané délky je dole i nahoře čtverec podle šířky. */
function longerTop(p: PartInput, top: FootingWidth): boolean {
  const fixed = (w: FootingWidth) => ('fixed' in w ? w.fixed : 0);
  return (p.topLength ?? fixed(top)) > (p.length ?? fixed(p.width));
}

/** Zkosení potřebuje šířku nahoře a výšku, která se do části vejde; nahoře nesmí být část širší než dole. */
function checkTaper(shape: FootingType['shape'], p: PartInput): void {
  if (p.profile !== 'taper') {
    if (p.taperHeight !== undefined)
      fail('invalid', `Výšku zkosení má jen zkosená část, „${p.name}“ zkosená není`);
    return;
  }
  const { topWidth: top, width, taperHeight: slope, height } = p;
  if (!top || !slope) fail('invalid', `Zkosená část „${p.name}“ potřebuje topWidth a taperHeight`);
  if (!widthOk(top)) fail('invalid', `Část „${p.name}“ má nahoře zápornou šířku`);
  if (height !== 'rest' && slope > height)
    fail('invalid', `Zkosení ${slope} mm je vyšší než část „${p.name}“ (${height} mm)`);
  if (widerTop(top, width) || (shape === 'pad' && longerTop(p, top)))
    fail('invalid', `Zkosená část „${p.name}“ nesmí být nahoře širší než dole`);
}

function checkedParts(
  m: Model,
  shape: FootingType['shape'],
  list: readonly PartInput[],
  newId: IdGenerator,
): FootingPart[] {
  if (list.filter((p) => p.height === 'rest').length > 1)
    fail('invalid', 'Zbytek výšky smí mít jen jedna část');
  return list.map((p) => {
    if (!m.materials[p.materialId]) fail('not-found', `Materiál ${p.materialId} neexistuje`);
    if (p.profile === 'step' && !p.topWidth)
      fail('invalid', `Stupňovitá část „${p.name}“ potřebuje topWidth`);
    checkPlan(shape, p);
    checkTaper(shape, p);
    if (!widthOk(p.width)) fail('invalid', `Část „${p.name}“ má zápornou šířku`);
    return { ...p, id: p.id ?? newId(), profile: p.profile ?? 'rect' };
  });
}

export function applied(m: Model, t: FootingType, p: Fields, newId: IdGenerator): FootingType {
  const mark = p.mark?.trim();
  if (mark && Object.values(m.footingTypes).some((x) => x.id !== t.id && x.mark === mark))
    fail('invalid', `Značku ${mark} už má jiný typ základu`);
  const next: FootingType = {
    ...t,
    ...(p.top && { top: p.top }),
    name: p.name?.trim() || t.name,
    mark: mark || t.mark,
    parts: p.parts ? checkedParts(m, t.shape, p.parts, newId) : t.parts,
    axis: p.axis ?? t.axis,
    endExtension: p.endExtension ?? t.endExtension,
    stepOverlap: p.stepOverlap ?? t.stepOverlap,
    concreteClass: p.concreteClass?.trim() || t.concreteClass,
    pour: p.pour ?? t.pour,
  };
  return withExtras(m, next, p, newId);
}

export const footingTypeCreate = defineCommand<Fields & { from?: string }>({
  name: 'footingType.create',
  label: 'Nový typ základu',
  description:
    'Založí typ základu podle vzoru from (klíč knihovny, nebo id typu v projektu) a přepíše zadaná pole. Části ' +
    'jdou shora dolů: šířka podle nosné vrstvy stěny s přesahy a nejmenší šířkou, výška v mm nebo zbytek.',
  group: GROUP,
  examples: [{ from: 'strip-400', name: 'Pas 450' }],
  params: S.object({ from: TYPE_SCHEMA, ...FIELDS }, []),
  run(model, p, ctx) {
    const src = ensureFootingType(model, p.from, ctx.newId);
    // Vzor z knihovny, který v projektu ještě nebyl, je rovnou nový typ.
    const fresh = !model.footingTypes[src.type.id];
    const base = fresh ? src.type : copied(src.model, src.type, ctx.newId);
    const t = applied(src.model, base, p, ctx.newId);
    return { model: putFootingType(src.model, t), created: [t.id] };
  },
});

/** Nový výchozí horní líc převezmou pasy, které se dosud držely výchozího; ruční a vlastní zůstanou. */
function withTypeTop(m: Model, was: FootingType, now: FootingType): Model {
  const [from, to] = [was.top ?? 'slab', now.top ?? 'slab'];
  if (from === to) return m;
  const list = usedBy(m, now.id).filter((f) => !f.manual?.top && f.top.at === from && !f.top.offset);
  return putFootings(
    m,
    list.map((f) => ({ ...f, top: { at: to, offset: 0 } })),
  );
}

export const footingTypeUpdate = defineCommand<Fields & { typeId: Id }>({
  name: 'footingType.update',
  label: 'Upravit typ základu',
  description:
    'Změní typ základu; všechny základy tohoto typu se přepočítají (ruční úpravy kusů zůstanou). ' +
    'parts nahradí celý seznam částí; části, které zůstávají, pošli i s jejich id.',
  group: GROUP,
  examples: [{ typeId: 'FOOTING_TYPE_ID', endExtension: 200, pour: 'pit' }],
  params: S.object({ typeId: S.id, ...FIELDS }, ['typeId']),
  run(model, p, ctx) {
    const was = footingTypeOf(model, p.typeId);
    const t = applied(model, was, p, ctx.newId);
    const m = withTypeTop(putFootingType(model, t), was, t);
    checkDepth(
      m,
      usedBy(m, t.id).map((f) => f.id),
    );
    return { model: m };
  },
});
