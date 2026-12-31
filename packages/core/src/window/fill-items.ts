// Položky kresby společné oknům a dveřím (NZ3, akceptační list 2 a 5–6): stejné části mají okno i dveře, ale
// každé svůj klíč (`window.*` / `door.*`) jako kategorie Okna a Dveře v Revitu – skrytí kování dveří neskryje
// kování oken. Generátor volí předponu podle druhu typu (`fillPrefix`).
import { shadingItems } from './shading/draw-items.ts';
import { ALWAYS, FROM, type ItemDetail, type ItemValue } from '../style/items/types.ts';

export type FillPrefix = 'window' | 'door';

/** Předpona klíčů položek podle druhu typu výplně (okno / dveře). */
export const fillPrefix = (kind: string): FillPrefix => (kind === 'door' ? 'door' : 'window');

/** Dřívější „podprvek kresby“: vidět ve Studii (hrubá) a v Projektu (střední, jemná). */
export const part = (study: boolean, project: boolean): Readonly<Record<ItemDetail, ItemValue>> => ({
  coarse: { visible: study },
  medium: { visible: project },
  fine: { visible: project },
});

/** Řez: Studie obrys a osa skla, Projekt průřezy profilů a osa skla, jemná sklo jako tabule (fill-cut.ts). */
const SECTION_CUT: Readonly<Record<ItemDetail, ItemValue>> = {
  coarse: { visible: true, options: { form: 'outline', glass: 'axis' } },
  medium: { visible: true, options: { form: 'profiles', glass: 'axis' } },
  fine: { visible: true, options: { form: 'profiles', glass: 'pane' } },
};

export const FORM_OPTION = {
  label: 'Tvar',
  description: 'outline = jen obrys hloubky rámu (zjednodušeně), profiles = průřezy profilů perem řezu.',
  enum: ['outline', 'profiles'],
  names: { outline: 'obrys', profiles: 'profily' },
} as const;

const GLASS_OPTION = {
  label: 'Sklo',
  description: 'axis = čára v ose zasklení, pane = obrys tloušťky zasklení (tabule).',
  enum: ['axis', 'pane'],
  names: { axis: 'čára v ose', pane: 'obrys tabule' },
} as const;

const BACK: ItemValue = { visible: true, lineType: 'dashed-fine' };

/**
 * Položky, které mají okno i dveře; `group` = skupina okna Nastavení zobrazení, `it` = „okno“ / „dveře“,
 * `noun` = „okna“ / „dveří“ (2. pád do popisů).
 */
export function fillItems<P extends FillPrefix>(p: P, group: string, it: string, noun: string) {
  return [
    ...planFillItems(p, group, it, noun),
    ...revealItems(p, group, noun),
    ...viewFillItems(p, group, noun),
    ...shadingItems(p, group, noun),
  ] as const;
}

/** Půdorys a řez: kování, parapety, zábradlí, výplň proříznutá rovinou řezu. */
function planFillItems<P extends FillPrefix>(p: P, group: string, it: string, noun: string) {
  return [
    {
      key: `${p}.planHardware` as const,
      kind: 'opening',
      group,
      label: 'Kování v půdorysu',
      description: `Půdorys: klika / madlo ${noun} u křídla na straně proti závěsům.`,
      views: ['plan'],
      defaults: part(false, true),
      quick: true,
    },
    {
      key: `${p}.sills` as const,
      kind: 'opening',
      group,
      label: 'Parapety',
      description: `Vnitřní a vnější parapet ${noun} v půdorysu, pohledu a řezu (s okapničkou).`,
      views: ['plan', 'section', 'elevation'],
      defaults: part(false, true),
      quick: true,
    },
    {
      key: `${p}.railing` as const,
      kind: 'opening',
      group,
      label: 'Zábradlí v půdorysu',
      description: `Půdorys: zábradlí ${noun} (francouzské okno) čarou před rámem; tovární jen jemná podrobnost.`,
      views: ['plan'],
      line: 'projection',
      defaults: FROM.fine,
    },
    {
      key: `${p}.sectionCut` as const,
      kind: 'opening',
      group,
      label: 'V řezu',
      description:
        `Řez: ${it} proříznuté rovinou řezu – průřezy rámu, křídla a prahu perem řezu, sklo a parapety perem ` +
        'pohledu. Tvar obrys / průřezy, sklo osou nebo jako tabule.',
      views: ['section'],
      line: 'cut',
      defaults: SECTION_CUT,
      options: {
        form: FORM_OPTION,
        glass: GLASS_OPTION,
      },
    },
  ] as const;
}

/** Materiál stěny v ostění (O1): čáry má stěna, položka je jen skryje nebo přepíše (reveal/style.ts). */
function revealItems<P extends FillPrefix>(p: P, group: string, noun: string) {
  const common = {
    kind: 'opening',
    group,
    views: ['plan', 'section', 'elevation'],
    line: 'cut',
    defaults: ALWAYS,
  } as const;
  return [
    {
      ...common,
      key: `${p}.revealFinish` as const,
      label: 'Omítka v ostění',
      description:
        `Půdorys, řez, pohled: omítka nebo obklad stěny zalomené do ostění ${noun}. Skrytá končí na hraně ` +
        'otvoru; pero, barva a typ čáry platí v půdorysu a řezu. 3D ani výkaz se nemění.',
    },
    {
      ...common,
      key: `${p}.revealInsulation` as const,
      label: 'Zateplení v ostění',
      description:
        `Půdorys, řez, pohled: zateplení stěny přetažené přes rám ${noun} a zalomené do ostění. Skryté končí ` +
        'na hraně otvoru; pero, barva a typ čáry platí v půdorysu a řezu. 3D ani výkaz se nemění.',
    },
  ] as const;
}

/** Značky a kování v pohledu, fasádě a řezu. */
function viewFillItems<P extends FillPrefix>(p: P, group: string, noun: string) {
  return [
    {
      key: `${p}.viewOpeningBack` as const,
      kind: 'opening',
      group,
      label: 'Značka otevírání od pozorovatele',
      description:
        `Pohled, fasáda, řez: čára značky otevírání křídla ${noun}, které se otvírá od pozorovatele ` +
        '(zakrytá hrana), drobně čárkovaná jako k pozorovateli (připomínka uživatele 2026-12-10).',
      views: ['section', 'elevation'],
      line: 'hidden',
      defaults: { coarse: BACK, medium: BACK, fine: BACK },
    },
    {
      key: `${p}.viewHardware` as const,
      kind: 'opening',
      group,
      label: 'Kování v pohledu',
      description: `Pohled, fasáda, řez: klika / madlo / koule na křídle ${noun} (ze strany, kde kování je).`,
      views: ['section', 'elevation'],
      defaults: part(false, true),
      quick: true,
    },
    {
      key: `${p}.viewRosette` as const,
      kind: 'opening',
      group,
      label: 'Rozeta a štít kliky v pohledu',
      description: `Pohled, fasáda, řez: rozeta nebo štít pod klikou ${noun}; tovární od střední podrobnosti.`,
      views: ['section', 'elevation'],
      defaults: FROM.medium,
    },
    {
      key: `${p}.viewLock` as const,
      kind: 'opening',
      group,
      label: 'Zámek v pohledu',
      description: `Pohled, fasáda, řez: kroužek cylindrické vložky pod klikou ${noun}; tovární jen jemná podrobnost.`,
      views: ['section', 'elevation'],
      defaults: FROM.fine,
    },
  ] as const;
}

/**
 * Položky výplně, které k otvoru nepatří („proč“ v info boxu): okno nevidí `door.*`, dveře `window.*`, otvor
 * bez výplně ani jedno. Vrací predikát „klíč nepatří“.
 */
export function foreignFillItems(
  types: Readonly<Record<string, { readonly kind: string }>>,
  fill: { readonly typeId: string } | undefined,
): (key: string) => boolean {
  const own = fill ? fillPrefix(types[fill.typeId]?.kind ?? 'window') : null;
  return (key) => {
    const pre = key.slice(0, key.indexOf('.'));
    return (pre === 'window' || pre === 'door') && pre !== own;
  };
}
