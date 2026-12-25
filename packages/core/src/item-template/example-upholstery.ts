// Vzory čalounění desky (STAV-calouneni 3): šest hotových dílů knihovny. Osy: x po šířce plochy, y od desky ven,
// z nahoru po ploše. Rozměry z průzkumu praxe (STAV-calouneni 1); potah 2 mm je odhad běžné potahové látky.
import type { CushionPattern, CushionShape } from './cushion-types.ts';
import type { CustomTemplateDef, Formula } from './custom-types.ts';
import type { ParamDef } from './measures.ts';

const mm = (key: string, label: string, value: number, min: number, max: number): ParamDef => ({
  ...{ key, label, unit: 'mm', default: value, min, max },
});
const ROLES = [
  { key: 'foam', label: 'Pěna' },
  { key: 'board', label: 'Podklad' },
  { key: 'fabric', label: 'Potah' },
];

interface Pattern {
  readonly name: string;
  readonly pattern: CushionPattern;
  readonly description: string;
  readonly foam: number;
  readonly radius: number;
  /** Rozteče a hloubka prošití. */
  readonly params?: readonly ParamDef[];
  readonly pitch?: CushionShape['pitch'];
  /** Největší zaoblení, které se vejde do nejmenšího dílku. */
  readonly room?: string;
  readonly extra?: Partial<CushionShape>;
  readonly roles?: CustomTemplateDef['roles'];
}

/** Šablona čalounění: šířku a výšku převezme od plochy desky, tloušťku drží svou. */
const upholstery = (p: Pattern): CustomTemplateDef => ({
  name: p.name,
  markPrefix: 'CA',
  function: 'hardware',
  mounts: ['upholstery'],
  takes: { width: 'šířka', height: 'výška', depth: 'pěna' },
  description: p.description,
  params: [
    mm('šířka', 'Šířka', 1200, 60, 4000),
    mm('výška', 'Výška', 450, 60, 3000),
    mm('pěna', 'Tloušťka pěny', p.foam, 10, 150),
    mm('podklad', 'Podklad (0 = přímo na desku)', 0, 0, 30),
    ...(p.params ?? []),
    mm('zaoblení', 'Zaoblení hran', p.radius, 3, 60),
    mm('rohy', 'Zaoblení rohů (0 = jako hrany)', 0, 0, 1000),
  ],
  derived: [
    // Zaoblení a prošití se podřídí tenké pěně a malé ploše, ať změna desky díl nerozbije.
    {
      key: 'r',
      formula: `min(zaoblení, pěna - 4, 0.4 * šířka, 0.4 * výška${p.room ? `, ${p.room}` : ''})`,
    },
    { key: 'roh', formula: 'min(rohy, šířka / 2 - 2, výška / 2 - 2)' },
    ...(p.pitch ? [{ key: 'hloubka', formula: 'min(prošití, pěna - 6)' }] : []),
  ],
  roles: [...ROLES, ...(p.roles ?? [])],
  parts: [
    {
      ...{ id: 'c', name: 'Čalounění', role: 'foam' },
      shape: {
        ...{ kind: 'cushion', axis: 'y', pattern: p.pattern, radius: 'r', corner: 'roh' },
        ...(p.pitch !== undefined && { pitch: p.pitch, depth: 'hloubka' }),
        base: { role: 'board', t: 'podklad' },
        cover: { role: 'fabric', t: 2 },
        ...p.extra,
      },
      ...{ x: 0, y: 0, z: 0, dx: 'šířka', dy: 'podklad + pěna', dz: 'výška' },
    },
  ],
});

const seam = (value: number) => mm('prošití', 'Hloubka prošití', value, 3, 60);
const PITCH = mm('rozteč', 'Šířka kanálu', 150, 60, 400);
const BUTTONS = { role: 'button', d: 'knoflík' } as const;
const buttonRole = { key: 'button', label: 'Knoflíky' };
// Skutečná rozteč je nejméně dvě třetiny zadané (jeden dílek má celou plochu); zaoblení smí mít necelou půlku.
const third = (key: Formula) => `0.3 * ${key}`;

export const PLAIN_CUSHION = upholstery({
  name: 'Hladké čalounění',
  pattern: 'plain',
  description: 'Hladký sedák, opěrák nebo dvířka se zaoblenými hranami.',
  ...{ foam: 60, radius: 20 },
});

export const VERTICAL_CHANNELS = upholstery({
  name: 'Svislé kanály',
  pattern: 'vertical',
  description: 'Kanály vedle sebe se švy odshora dolů; počet vyjde z šířky a rozteče.',
  ...{ foam: 40, radius: 15, params: [PITCH, seam(18)], pitch: 'rozteč', room: third('rozteč') },
});

export const HORIZONTAL_CHANNELS = upholstery({
  name: 'Vodorovné kanály',
  pattern: 'horizontal',
  description: 'Kanály nad sebou se švy zleva doprava; počet vyjde z výšky a rozteče.',
  ...{ foam: 40, radius: 15, params: [PITCH, seam(18)], pitch: 'rozteč', room: third('rozteč') },
});

export const QUILTED_SQUARES = upholstery({
  name: 'Prošité čtverce',
  pattern: 'squares',
  description: 'Mělké prošití do čtverců bez knoflíků.',
  ...{ foam: 40, radius: 15 },
  params: [mm('rozteč', 'Rozteč prošití', 150, 60, 400), seam(12)],
  ...{ pitch: 'rozteč', room: third('rozteč') },
});

export const BUTTON_DIAMONDS = upholstery({
  name: 'Kosočtverce s knoflíky',
  pattern: 'diamonds',
  description: 'Hluboké prošití s knoflíky (chesterfield) na čelo postele nebo opěrák.',
  ...{ foam: 60, radius: 25 },
  params: [
    mm('rozteč', 'Rozteč knoflíků vodorovně', 200, 100, 400),
    mm('rozteč_v', 'Rozteč knoflíků svisle', 200, 100, 400),
    seam(35),
    mm('knoflík', 'Průměr knoflíku', 24, 12, 40),
  ],
  pitch: ['rozteč', 'rozteč_v'],
  room: `${third('rozteč')}, ${third('rozteč_v')}`,
  ...{ extra: { buttons: BUTTONS }, roles: [buttonRole] },
});

export const PIPED_CUSHION = upholstery({
  name: 'Hladké s lemem',
  pattern: 'plain',
  description: 'Hladké čalounění se šňůrou (kedrem) po obvodu líce.',
  ...{ foam: 60, radius: 12, params: [mm('lem', 'Průměr lemu', 5, 3, 12)] },
  extra: { piping: { role: 'cord', d: 'lem' } },
  roles: [{ key: 'cord', label: 'Lem' }],
});

/** Vzory podle klíče knihovny (parametr `template`). */
export const UPHOLSTERY_LIBRARY: Readonly<Record<string, CustomTemplateDef>> = {
  'upholstery-plain': PLAIN_CUSHION,
  'upholstery-channels-v': VERTICAL_CHANNELS,
  'upholstery-channels-h': HORIZONTAL_CHANNELS,
  'upholstery-squares': QUILTED_SQUARES,
  'upholstery-diamonds': BUTTON_DIAMONDS,
  'upholstery-piped': PIPED_CUSHION,
};
