// Položky kresby schodiště a zábradlí v řezu a pohledu (návrh nastavení zobrazení 2.6, etapa NZ5): obrys řezu,
// hranice dílů a jádra, výplň a šrafa, vyčernění oceli, hrany v pohledu – stejná sada pro oba druhy jako šablona
// vrstvených konstrukcí (layered/items.ts). Tovární hodnoty = kresba před NZ5.
import type { ElementGraphics } from '../style/graphics.ts';
import type { CutLook } from '../layered/look.ts';
import { ALWAYS, FROM, UNTIL_MEDIUM } from '../style/items/types.ts';

export type SolidKind = 'stair' | 'railing';

/** `of` = 2. pád do názvů a popisů. */
export function solidItems<K extends SolidKind>(kind: K, w: { readonly group: string; readonly of: string }) {
  const base = { kind, group: w.group } as const;
  return [
    {
      ...base,
      key: `${kind}.cut` as const,
      label: `Obrys řezu ${w.of}`,
      description: `Řez: obrys ${w.of} v rovině řezu perem řezu.`,
      views: ['section'],
      line: 'cut',
      defaults: ALWAYS,
    },
    {
      ...base,
      key: `${kind}.layers` as const,
      label: `Hranice dílů ${w.of} v řezu`,
      description:
        'Řez: čáry mezi díly z různých materiálů; tovární od střední podrobnosti.' +
        (kind === 'stair' ? ' Skrytá = skladba jako jeden obrys v nosném materiálu.' : ''),
      views: ['section'],
      line: 'layer',
      defaults: FROM.medium,
    },
    {
      ...base,
      key: `${kind}.core` as const,
      label: `Hranice ${w.of} s nenosnou vrstvou`,
      description:
        'Řez: hrana na styku s nenosnou vrstvou sousedního prvku (podlaha, omítka) perem řezu; tovární jen ' +
        'jemná podrobnost. Skrytá = kreslí se jako hranice dílů.',
      views: ['section'],
      line: 'cut',
      defaults: FROM.fine,
    },
    {
      ...base,
      key: `${kind}.hatch` as const,
      label: `Výplň a šrafa ${w.of}`,
      description: 'Řez: plocha dílů v barvě a šrafě materiálu; tovární od střední podrobnosti.',
      views: ['section'],
      defaults: FROM.medium,
      alsoIn: ['Šrafy'],
    },
    {
      ...base,
      key: `${kind}.steelFill` as const,
      label: `Vyčernění oceli ${w.of}`,
      description:
        'Řez: plná výplň ocelových dílů barvou čar (ČSN 01 3420); tovární hrubá a střední podrobnost.',
      views: ['section'],
      defaults: UNTIL_MEDIUM,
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

/** Čáry a šrafa řezaného schodiště nebo zábradlí; všechny díly jsou nosné (core). */
export function solidLook(kind: SolidKind, g: ElementGraphics): CutLook {
  const hatch = g.item(`${kind}.hatch`) !== null;
  return {
    outline: g.item(`${kind}.cut`)?.stroke ?? null,
    layer: g.item(`${kind}.layers`)?.stroke ?? null,
    core: g.item(`${kind}.core`)?.stroke ?? null,
    seam: null,
    hatch,
    crossHatch: hatch,
  };
}
