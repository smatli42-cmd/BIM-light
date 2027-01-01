// Šablona položek kresby vrstvených konstrukcí (návrh nastavení zobrazení 2.6, etapa NZ4): stěna, deska
// a střecha mají stejnou sadu – obrys řezu, hranice vrstev, hranice jádra, dělicí čára stejného materiálu,
// výplň a šrafa materiálu, skladba (rozsah), hrany v pohledu. Stejné položky platí v půdorysu i řezu (Rozhodl
// Code 7 návrhu); jiný vzhled řezu = styl řezu nebo místní úprava řezu. Tovární hodnoty = kresba před NZ4:
// hrubá jen obrys, střední vrstvy a šrafy, jemná navíc hranice jádra perem řezu.
import { ALWAYS, FROM, NEVER, sameIn, type ItemViewKind } from '../style/items/types.ts';
import { LAYER_SCOPES, type LayeredKind } from './scope.ts';

export const SCOPE_OPTION = {
  label: 'Rozsah skladby',
  description:
    'Konstrukční zobrazení: all = celá skladba, no-finish = bez povrchů, core = jen jádro, bearing-core = jen ' +
    'jádro nosných prvků (nenosné se nekreslí). Jen kresba, model beze změny.',
  enum: LAYER_SCOPES,
  names: {
    all: 'celá skladba',
    'no-finish': 'bez povrchů',
    core: 'jen jádro',
    'bearing-core': 'jen jádro nosných',
  },
} as const;

/** 2. pád do popisů a zobrazení, kde se skladba kreslí (deska a střecha jen v řezu). */
interface Words {
  readonly group: string;
  readonly of: string;
  readonly views: readonly ItemViewKind[];
}

/** Položky jednoho druhu; výplň a šrafa se ukazuje i ve skupině Šrafy vedle hlavní položky Šrafy řezu. */
export function layeredItems<K extends LayeredKind>(kind: K, w: Words) {
  const base = { kind, group: w.group, views: w.views };
  const where = w.views.includes('plan') ? 'Půdorys a řez' : 'Řez';
  return [
    {
      ...base,
      key: `${kind}.cut` as const,
      label: `Obrys řezu ${w.of}`,
      description: `Půdorys a řez: obrys ${w.of} v rovině řezu perem řezu, spojený přes napojené prvky.`,
      views: ['plan', 'section'],
      line: 'cut',
      defaults: ALWAYS,
    },
    {
      ...base,
      key: `${kind}.layers` as const,
      label: `Hranice vrstev ${w.of}`,
      description: `${where}: čáry mezi vrstvami z různých materiálů; tovární od střední podrobnosti (Studie ne).`,
      line: 'layer',
      defaults: FROM.medium,
    },
    {
      ...base,
      key: `${kind}.mark` as const,
      label: `Čáry vrstev zvolené ve skladbě ${w.of}`,
      description:
        `${where}: čára na hraně vrstvy, která ji má ve skladbě zapnutou (fólie, hranice bednění a izolace), i když ` +
        'jsou hranice vrstev skryté. Skrytá = platí jen hranice vrstev.',
      line: 'layer',
      defaults: ALWAYS,
    },
    {
      ...base,
      key: `${kind}.core` as const,
      label: `Hranice nosného jádra ${w.of}`,
      description:
        `${where}: čára kolem nosného jádra skladby perem řezu; tovární jen jemná podrobnost. Skrytá = jádro ` +
        'ohraničuje běžná hranice vrstev.',
      line: 'cut',
      defaults: FROM.fine,
    },
    {
      ...base,
      key: `${kind}.seam` as const,
      label: `Dělicí čára stejného materiálu ${w.of}`,
      description:
        `${where}: čára mezi sousedními prvky ze stejného materiálu. Skrytá = průchozí materiál (prvky splynou); ` +
        'rychlý přepínač Zobrazení ⋯ › Průchozí materiál.',
      line: 'layer',
      defaults: NEVER,
    },
    {
      ...base,
      key: `${kind}.hatch` as const,
      label: `Výplň a šrafa materiálu ${w.of}`,
      description:
        `${where}: plocha vrstev v barvě a šrafě materiálu; tovární od střední podrobnosti. Skrytá = jen čáry ` +
        '(a výplň sady, ve Studii šedá); jen čáry šraf bez výplně vypíná položka Šrafy řezu.',
      defaults: FROM.medium,
      alsoIn: ['Šrafy'],
    },
    {
      ...base,
      key: `${kind}.composition` as const,
      label: `Skladba ${w.of} v řezu`,
      description:
        `${where}: které vrstvy se kreslí (konstrukční zobrazení) – celá skladba, bez povrchů, jen jádro, jen ` +
        'jádro nosných. Skrytá = řezaná plocha se nekreslí vůbec.',
      defaults: sameIn({ visible: true, options: { scope: 'all' } }),
      options: { scope: SCOPE_OPTION },
    },
    {
      ...base,
      key: `${kind}.view` as const,
      label: `Hrany ${w.of} v pohledu`,
      description:
        'Řez a pohled: viditelné hrany za rovinou řezu a na fasádě (prvek dál zakrývá, co je za ním).',
      views: ['section', 'elevation'],
      line: 'projection',
      defaults: ALWAYS,
    },
  ] as const;
}
