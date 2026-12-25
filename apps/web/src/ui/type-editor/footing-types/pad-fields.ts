// Patka: číselná pole, souhrny sekcí, věty pod náhledem a úpravy částí (docs/maketa-zaklady.md, E4). Šířka, délka
// a výška patří hlavní části, ostatní části jsou podkladní vrstvy.
import {
  padMain,
  padResized,
  partSize,
  sizedPart,
  type FootingPart,
  type FootingProfile,
  type FootingType,
  type Model,
} from '@bim-light/core';
import type { FieldHint } from '../../field-picture/active-field.ts';
import { mm } from '../../field-picture/drawing.ts';
import {
  PAD_HEIGHT,
  PAD_LENGTH,
  PAD_STEP,
  PAD_TAPER,
  PAD_TOP_LENGTH,
  PAD_UPRIGHT,
  PAD_WIDTH,
  underKey,
} from '../../footing-picture/index.ts';
import type { FieldDef } from '../shell/kind.ts';
import { slopeFor, type PartDraft } from './parts-edit.ts';

type Def = Omit<FieldDef, 'command'>;

export const underField = (i: number, field: string): string => `footing-under-${i + 1}-${field}`;

/** Přesah podkladní vrstvy přes hlavní část na každou stranu (mm). */
export const overOf = (main: FootingPart, p: FootingPart): number =>
  (partSize(p).width - partSize(main).width) / 2;

const withPart = (t: FootingType, part: FootingPart, next: PartDraft): PartDraft[] =>
  t.parts.map((p) => (p === part ? next : p));

/** Rozměr patky jako parametry příkazu: části a název, který rozměr nese. */
export function padSizeParams(t: FootingType, width: number, length: number) {
  const { parts, name } = padResized(t, width, length);
  return { parts, name };
}

const stepParams = (t: FootingType, main: FootingPart, topWidth: number) => ({
  parts: withPart(t, main, { ...main, topWidth: { fixed: topWidth } }),
});

function underDefs(t: FootingType, main: FootingPart, p: FootingPart, i: number): Def[] {
  const size = partSize(main);
  return [
    {
      ...{ id: underField(i, 'height'), label: 'Tloušťka', k: underKey(i), v: 're', value: Number(p.height) },
      params: (height) => ({ parts: withPart(t, p, { ...p, height }) }),
    },
    {
      ...{
        id: underField(i, 'over'),
        label: 'Přesah',
        k: `${underKey(i)}o`,
        v: 're',
        value: overOf(main, p),
      },
      params: (v) => ({ parts: withPart(t, p, sizedPart(p, size.width + 2 * v, size.length + 2 * v)) }),
    },
  ];
}

/** Zkosená patka: šířka a délka nahoře, svislá část a zkosení (celková výška se dopočítá). */
function taperDefs(t: FootingType, main: FootingPart): Def[] {
  const { topWidth, topLength } = partSize(main);
  const [height, slope] = [Number(main.height), main.taperHeight ?? 0];
  const top = (width: number, length: number) => {
    const { topLength: _l, ...rest } = main;
    const next = { ...rest, topWidth: { fixed: width }, ...(length !== width && { topLength: length }) };
    return { parts: withPart(t, main, next) };
  };
  const high = (upright: number, taperHeight: number) => ({
    parts: withPart(t, main, { ...main, height: upright + taperHeight, taperHeight }),
  });
  return [
    {
      ...{ id: 'footing-pad-top-width', label: 'Šířka nahoře', k: PAD_STEP, v: 're', value: topWidth },
      params: (v) => top(v, topLength),
    },
    {
      ...{
        id: 'footing-pad-top-length',
        label: 'Délka nahoře',
        k: PAD_TOP_LENGTH,
        v: 'pu',
        value: topLength,
      },
      params: (v) => top(topWidth, v),
    },
    {
      ...{ id: 'footing-pad-upright', label: 'Výška svislé části', k: PAD_UPRIGHT, v: 're' },
      ...{ value: height - slope, params: (v: number) => high(v, slope) },
    },
    {
      ...{ id: 'footing-pad-taper', label: 'Výška zkosení', k: PAD_TAPER, v: 're', value: slope },
      params: (v) => high(height - slope, v),
    },
  ];
}

export function padDefs(t: FootingType): Def[] {
  const main = padMain(t);
  if (!main) return [];
  const { width, length, topWidth } = partSize(main);
  return [
    {
      ...{ id: 'footing-pad-width', label: 'Šířka', k: PAD_WIDTH, v: 're', value: width },
      params: (v) => padSizeParams(t, v, length),
    },
    {
      ...{ id: 'footing-pad-length', label: 'Délka', k: PAD_LENGTH, v: 'pu', value: length },
      params: (v) => padSizeParams(t, width, v),
    },
    {
      ...{ id: 'footing-pad-height', label: 'Výška', k: PAD_HEIGHT, v: 're', value: Number(main.height) },
      params: (height) => ({ parts: withPart(t, main, { ...main, height }) }),
    },
    ...(main.profile === 'step'
      ? [
          {
            ...{ id: 'footing-pad-step', label: 'Šířka stupně', k: PAD_STEP, v: 're', value: topWidth },
            params: (v: number) => stepParams(t, main, v),
          },
        ]
      : []),
    ...(main.profile === 'taper' ? taperDefs(t, main) : []),
    ...t.parts.flatMap((p, i) => (p === main ? [] : underDefs(t, main, p, i))),
  ];
}

/** Stupňovitá a zkosená patka je nahoře o dvě pětiny užší; mezi nimi rozměr nahoře zůstane, obdélník ho zahodí. */
export function padShaped(t: FootingType, profile: FootingProfile): PartDraft[] {
  const main = padMain(t);
  if (!main) return [...t.parts];
  const { topWidth, topLength, taperHeight: _t, ...rest } = main;
  const { width, length } = partSize(main);
  const top = (v: number) => Math.round((v * 0.6) / 50) * 50 || v;
  const slope = profile === 'taper' && { taperHeight: slopeFor(main.height) };
  if (topWidth && profile !== 'rect')
    return withPart(t, main, { ...rest, profile, topWidth, ...(topLength && { topLength }), ...slope });
  const narrow = { topWidth: { fixed: top(width) }, ...(length !== width && { topLength: top(length) }) };
  return withPart(t, main, { ...rest, profile, ...(profile !== 'rect' && narrow), ...slope });
}

export const withMaterial = (t: FootingType, part: FootingPart, materialId: string): PartDraft[] =>
  withPart(t, part, { ...part, materialId });

/** Nová podkladní vrstva pod patkou: 100 mm s přesahem 100 na každou stranu, materiál patky. */
export function withUnder(t: FootingType): PartDraft[] {
  const main = padMain(t);
  if (!main) return [...t.parts];
  const { width, length } = partSize(main);
  const {
    id: _id,
    topWidth: _w,
    topLength: _l,
    taperHeight: _t,
    ...rest
  } = sizedPart(main, width + 200, length + 200);
  return [...t.parts, { ...rest, name: 'Podkladní vrstva', profile: 'rect', height: 100 }];
}

export const withoutPart = (t: FootingType, part: FootingPart): PartDraft[] =>
  t.parts.filter((p) => p !== part);

/** Popisek v seznamu typů: „prostý beton“, „900 / 500“. */
export function padSizeText(m: Model, t: FootingType): string {
  const main = padMain(t);
  if (!main) return '';
  const { width, topWidth } = partSize(main);
  if (main.profile !== 'rect') return `${mm(width)} / ${mm(topWidth)}`;
  const name = (m.materials[main.materialId]?.name ?? '').toLocaleLowerCase('cs');
  return name === 'beton prostý' ? 'prostý beton' : name;
}

const PAD_SHAPES: Readonly<Record<FootingProfile, string>> = {
  rect: 'obdélník',
  step: 'stupňovitá',
  taper: 'zkosená',
};

export function padSums(t: FootingType) {
  const main = padMain(t);
  const size = main ? partSize(main) : null;
  const under = t.parts.filter((p) => p !== main);
  const shape = PAD_SHAPES[main?.profile ?? 'rect'];
  return {
    shape: size ? `${shape} ${mm(size.width)} × ${mm(size.length)} × ${mm(Number(main?.height))}` : '',
    place: 'na střed',
    under:
      under.map((p) => `${p.name.toLocaleLowerCase('cs')} ${mm(Number(p.height))}`).join(' · ') || 'žádné',
    props: `${t.concreteClass} · IfcFooting`,
  };
}

export function padHelp(count: number, t: FootingType): Record<string, FieldHint> {
  const main = padMain(t);
  const plan: FieldHint = [
    'Půdorysný rozměr',
    count === 2 ? 'u obou patek typu stejný.' : 'u všech patek typu stejný.',
  ];
  const under = t.parts.flatMap((p, i): [string, FieldHint][] =>
    p === main ? [] : [[underKey(i), [p.name, 'leží pod patkou a prodlouží ji dolů.']]],
  );
  return {
    ...Object.fromEntries(under),
    [PAD_WIDTH]: plan,
    [PAD_LENGTH]: plan,
    [PAD_HEIGHT]: ['Výška', 'horní líc zůstane, posune se základová spára.'],
    [PAD_STEP]:
      main?.profile === 'taper'
        ? ['Šířka nahoře', 'na horním líci, boky se k ní zkosí.']
        : ['Horní stupeň', 'užší horní polovina výšky.'],
    [PAD_TOP_LENGTH]: ['Délka nahoře', 'na horním líci, čela se k ní zkosí.'],
    [PAD_UPRIGHT]: ['Svislá část', 'plný rozměr od základové spáry.'],
    [PAD_TAPER]: ['Zkosení', 'měří se od horního líce.'],
    anch: ['Kotvení sloupku', 'značka v řezu, výrobek vybere statik.'],
    ax: ['Střed', 'patka sedí pod osou sloupku.'],
  };
}
