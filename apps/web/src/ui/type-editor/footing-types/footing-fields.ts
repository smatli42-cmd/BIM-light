// Základy: číselná pole, souhrny sekcí a věty pod náhledem (docs/maketa-zaklady.md, typy.mjs).
import { earthText } from '@bim-light/core';
import type { FootingAxis, FootingPart, FootingType, FootingWidth, Model } from '@bim-light/core';
import type { FieldHint } from '../../field-picture/active-field.ts';
import { mm } from '../../field-picture/drawing.ts';
import {
  coverKey,
  EARTH,
  fixedKey,
  leftKey,
  overKey,
  partKey,
  rightKey,
  stepKey,
  taperKey,
  uprightKey,
  widthKey,
} from '../../footing-picture/index.ts';
import type { FieldDef } from '../shell/kind.ts';
import { mainPart, partWidth, patched, withModule } from './parts-edit.ts';

export const partField = (i: number, field: string): string => `footing-part-${i + 1}-${field}`;

/** Šířka jako číselná pole: přesahy a nejmenší šířka, nebo pevná. `k` = klíč kóty, `name` = začátek jména pole. */
function widthDefs(
  t: FootingType,
  i: number,
  field: 'width' | 'topWidth',
  w: FootingWidth,
): Omit<FieldDef, 'command'>[] {
  const step = field === 'topWidth';
  const name = (x: string) => partField(i, step ? `top-${x}` : x);
  const over = step ? stepKey(i) : overKey(i);
  const own = step ? stepKey(i) : widthKey(i);
  const def = (id: string, label: string, k: string, value: number, make: (v: number) => FootingWidth) => ({
    ...{ id: name(id), label, k, v: 're', value },
    params: (v: number) => ({ parts: patched(t, i, { [field]: make(v) }) }),
  });
  if ('fixed' in w)
    return [
      def(
        'fixed',
        step ? (t.parts[i]?.profile === 'taper' ? 'Šířka nahoře' : 'Šířka stupně') : 'Pevná šířka',
        `${fixedKey(own)} ${own}`,
        w.fixed,
        (fixed) => ({
          fixed,
        }),
      ),
    ];
  return [
    def('left', 'Přesah vlevo', leftKey(over), w.left, (left) => ({ ...w, left })),
    def('right', 'Přesah vpravo', rightKey(over), w.right, (right) => ({ ...w, right })),
    def('min', 'Nejmenší šířka', `${own}min`, w.min, (min) => ({ ...w, min })),
  ];
}

/** Zkosená část: změna jedné z obou výšek nechá druhou, celková výška se dopočítá. */
function taperDefs(t: FootingType, p: FootingPart, i: number): Omit<FieldDef, 'command'>[] {
  const { height, taperHeight: slope } = p;
  if (p.profile !== 'taper' || slope === undefined) return [];
  const def = (
    id: string,
    label: string,
    k: string,
    value: number,
    make: (v: number) => Partial<FootingPart>,
  ) => ({
    ...{ id: partField(i, id), label, k, v: 're', value },
    params: (v: number) => ({ parts: patched(t, i, make(v)) }),
  });
  if (height === 'rest')
    return [def('taper', 'Výška zkosení', taperKey(i), slope, (taperHeight) => ({ taperHeight }))];
  const upright = height - slope;
  return [
    def('upright', 'Výška svislé části', uprightKey(i), upright, (v) => ({ height: v + slope })),
    def('taper', 'Výška zkosení', taperKey(i), slope, (v) => ({ taperHeight: v, height: upright + v })),
  ];
}

function partDefs(t: FootingType, p: FootingPart, i: number): Omit<FieldDef, 'command'>[] {
  return [
    ...(p.height === 'rest'
      ? []
      : [
          {
            ...{ id: partField(i, 'height'), label: 'Výška', k: partKey(i), v: 're', value: p.height },
            params: (v: number) => ({ parts: patched(t, i, { height: v }) }),
          },
        ]),
    ...widthDefs(t, i, 'width', p.width),
    ...(p.profile !== 'rect' && p.topWidth ? widthDefs(t, i, 'topWidth', p.topWidth) : []),
    ...taperDefs(t, p, i),
  ];
}

/** Krytí zemnicího pásku a tloušťky vrstev izolace. */
function extraDefs(t: FootingType): Omit<FieldDef, 'command'>[] {
  const cover = t.cover ?? [];
  return [
    ...(t.earthStrip
      ? [
          {
            ...{ id: 'footing-type-earth-cover', label: 'Krytí betonem', k: EARTH, v: 're' },
            value: t.earthStrip.cover,
            params: (v: number) => ({ earthStrip: { cover: v } }),
          },
        ]
      : []),
    ...cover.map((l, i) => ({
      ...{ id: `footing-cover-${i + 1}`, label: 'Tloušťka izolace', k: coverKey(i), v: 're' },
      value: l.thickness,
      params: (v: number) => ({ cover: cover.map((x, n) => (n === i ? { ...x, thickness: v } : x)) }),
    })),
  ];
}

export function footingDefs(m: Model, id: string): FieldDef[] {
  const t = m.footingTypes[id];
  if (!t) return [];
  const rest = t.parts.findIndex((p) => p.height === 'rest');
  const list: Omit<FieldDef, 'command'>[] = [
    ...(rest < 0
      ? []
      : [
          {
            ...{ id: 'footing-type-module', label: 'Modul výšky', k: 'mod', v: 're' },
            value: t.parts[rest]?.module ?? 0,
            params: (v: number) => ({ parts: withModule(t, rest, v) }),
          },
        ]),
    {
      ...{ id: 'footing-type-overlap', label: 'Překrytí v odskoku', k: 'over-step', v: 're' },
      ...{ value: t.stepOverlap, params: (v: number) => ({ stepOverlap: v }) },
    },
    ...t.parts.flatMap((p, i) => partDefs(t, p, i)),
    {
      ...{ id: 'footing-type-end', label: 'Přesah volného konce', k: 'end', v: 'pu', value: t.endExtension },
      params: (v: number) => ({ endExtension: v }),
    },
    ...extraDefs(t),
  ];
  return list.map((d) => ({
    ...d,
    command: 'footingType.update',
    params: (v) => ({ typeId: t.id, ...d.params(v) }),
  }));
}

/** „600 × 500 + 300“, „800 / 500 + 300“; typ, jehož širší část bere zbytek: „400 × zbytek výšky“. */
export function footingSize(t: FootingType): string {
  const i = mainPart(t);
  const main = t.parts[i];
  if (!main) return '';
  const height = main.height === 'rest' ? 'zbytek výšky' : mm(main.height);
  const top = main.profile !== 'rect' && main.topWidth ? partWidth({ width: main.topWidth }) : null;
  const base = top === null ? `${mm(partWidth(main))} × ${height}` : `${mm(partWidth(main))} / ${mm(top)}`;
  const others = t.parts.filter((_, n) => n !== i).map((p) => mm(partWidth(p)));
  return [base, ...others].join(' + ');
}

export const AXIS_NAMES: Readonly<Record<FootingAxis, string>> = {
  center: 'střed zdiva',
  outer: 'vnější líc',
  inner: 'vnitřní líc',
};
const AXIS_SUM: Readonly<Record<FootingAxis, string>> = {
  center: 'na střed zdiva',
  outer: 'u vnějšího líce',
  inner: 'u vnitřního líce',
};

const lower = (s: string) => s.charAt(0).toLocaleLowerCase('cs') + s.slice(1);

export function footingSums(t: FootingType) {
  const part = (p: FootingPart) =>
    `${lower(p.name)} ${mm(partWidth(p))}${p.height === 'rest' ? '' : ` × ${mm(p.height)}`}`;
  const module = t.parts.find((p) => p.height === 'rest')?.module;
  return {
    parts: t.parts.map(part).join(' · '),
    axis: `${AXIS_SUM[t.axis]} · přesah konce ${mm(t.endExtension)}`,
    levels: `${t.top === 'host' ? 'pod stěnou' : 'pod deskou'}${module ? ` · modul ${mm(module)}` : ''}`,
    earth: t.earthStrip ? `${earthText(t.earthStrip)} · krytí ${mm(t.earthStrip.cover)}` : 'není',
    cover: t.cover?.length ? t.cover.map((l) => mm(l.thickness)).join(' + ') + ' mm' : 'není',
    props: `${t.concreteClass} · IfcFooting`,
  };
}

const partHint = (m: Model, p: FootingPart): FieldHint => {
  const material = lower(m.materials[p.materialId]?.name ?? 'bez materiálu');
  if (p.height !== 'rest') return [p.name, `${material}, výška je pevná.`];
  return [
    p.name,
    p.module
      ? `${material}, dorovná výšku mezi pevnými částmi po ${mm(p.module)} mm.`
      : `${material}, vyplní zbytek výšky mezi horním lícem a základovou spárou.`,
  ];
};

export function footingHelp(m: Model, id: string): Record<string, FieldHint> {
  const t = m.footingTypes[id];
  const parts = t?.parts.flatMap((p, i): [string, FieldHint][] => [
    [partKey(i), partHint(m, p)],
    [
      widthKey(i),
      [
        'Šířka',
        'fixed' in p.width ? 'pevná, na stěně nezávisí.' : 'nosná vrstva stěny a přesah na obě strany.',
      ],
    ],
    [overKey(i), ['Přesah', 'o kolik je pas širší než nosná vrstva stěny.']],
    [
      stepKey(i),
      p.profile === 'taper'
        ? ['Šířka nahoře', 'na horním líci části, boky se k ní zkosí.']
        : ['Horní stupeň', 'užší horní polovina výšky části.'],
    ],
    [uprightKey(i), ['Svislá část', 'plná šířka od základové spáry; nese i výšku navíc.']],
    [taperKey(i), ['Zkosení', 'měří se od horního líce části.']],
  ]);
  return {
    ...Object.fromEntries(parts ?? []),
    mod: ['Modul', 'výška tvárnice; co na celé tvárnice nevyjde, dostane část pod ní.'],
    'over-step': ['Překrytí v odskoku', 'o kolik beton vyššího úseku přesahuje nad nižší.'],
    ax: ['Osa pasu', 'drží se nosné vrstvy stěny i po její změně.'],
    [EARTH]: [
      'Zemnicí pásek',
      `v ose pasů, krytí ${mm(t?.earthStrip?.cover ?? 0)} mm. Napojí se sám v rozích a stycích.`,
    ],
    ...Object.fromEntries(
      (t?.cover ?? []).map((l, i): [string, FieldHint] => [
        coverKey(i),
        ['Izolace základu', `${lower(m.materials[l.materialId]?.name ?? '')}, navazuje na sokl stěny.`],
      ]),
    ),
    end: ['Volný konec', 'pas přesahuje konec stěny.'],
    join: ['Roh a T', 'pasy se spojí samy, beton se počítá jednou.'],
    top: ['Horní líc', t?.top === 'host' ? 'sleduje spodek stěny.' : 'sleduje spodek základové desky.'],
  };
}
