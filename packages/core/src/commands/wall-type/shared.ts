// Společné části příkazů typu stěny (plán stěn Z1): popis vrstvy (z něj vzniká řádek editoru
// i nástroj pro AI, základ 15b), uložení s validací, volný název, oprava referenční čáry.
import { allWalls } from '../../wall/queries.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { storeTypeCompositions, syncTypes } from '../../composition/store.ts';
import { putElements, putWallType } from '../../model/update.ts';
import { mainBandIndex } from '../../wall-type/bands.ts';
import { typeHasCore } from '../../wall-type/composition.ts';
import {
  LAYER_FUNCTIONS,
  LAYER_LINES,
  LAYER_REVEALS,
  type HeightBand,
  type LayerEdge,
  type LayerReveal,
  type LayerVariable,
  type WallLayer,
  type WallType,
} from '../../wall-type/types.ts';
import { wallTypeErrors } from '../../wall-type/validate.ts';
import { S, type JsonSchema } from '../schema.ts';
import { fail } from '../types.ts';
import { uniqueName } from '../../model/unique-name.ts';

/** Nejtlustší vrstva, kterou jde zadat (mm); větší číslo je překlep. Uložený soubor se tím neomezuje. */
export const MAX_LAYER = 10000;

/** Vlastnosti vrstvy (popis parametrů, základ 15b). */
export const LAYER_FIELDS: Record<string, JsonSchema> = {
  materialId: { type: 'string', description: 'materiál (id z material.list)' },
  thickness: S.number('tloušťka vrstvy (mm)', { exclusiveMinimum: 0, maximum: MAX_LAYER }),
  function: S.enumOf(LAYER_FUNCTIONS, 'funkce: core = jádro, insulation = izolace, finish = povrch'),
  extendTop: S.number('prodloužení nahoře (mm)'),
  extendBottom: S.number('prodloužení dole (mm)'),
  variable: S.enumOf(
    ['slope', 'level', 'none'],
    'proměnná vrstva: slope = proměnná vrstva lichoběžníkové stěny / spádová vrstva desky ploché střechy, ' +
      'level = vyrovnávací vrstva desky (terče, štěrkové lože – horní líc nad ní vodorovný), none = žádná; ' +
      'každý druh jen jednou ve skladbě',
  ),
  reveal: S.enumOf(
    ['auto', ...LAYER_REVEALS],
    'ostění otvorů: wrap = vrstva se zalomí k rámu, stop = skončí na hraně otvoru, auto = podle funkce ' +
      '(povrch u líce a vnější izolace ano, jádro a vnitřní izolace ne)',
  ),
  line: S.enumOf(
    [...LAYER_LINES, 'none'],
    'čára na hraně vrstvy v řezu a v půdorysu stěny, i když jsou hranice vrstev skryté (sada Studie): inner = spodní / ' +
      'vnitřní hrana, outer = horní / vnější hrana, none = žádná. Fólie (do 5 mm) je vždy jedna čára. Všechny čáry ' +
      'najednou vypíná položka kresby wall.mark / slab.mark / roof.mark',
  ),
};

export const LAYER_SCHEMA = S.object(LAYER_FIELDS, ['materialId', 'thickness', 'function']);
export const BAND_INDEX: JsonSchema = {
  type: 'integer',
  minimum: 0,
  description: 'výškový pás (0 = nejnižší, sokl; výchozí hlavní = nejvyšší)',
};
export const LAYER_INDEX: JsonSchema = {
  type: 'integer',
  minimum: 0,
  description: 'pořadí vrstvy od referenční strany (0 = první)',
};

export type LayerInput = Pick<WallLayer, 'materialId' | 'thickness' | 'function'> &
  Partial<Pick<WallLayer, 'extendTop' | 'extendBottom'>> &
  Flags;

/** Příznaky vrstvy, které jde vrátit na výchozí. */
interface Flags {
  variable?: LayerVariable | 'none';
  reveal?: LayerReveal | 'auto';
  line?: LayerEdge | 'none';
}

export const toLayer = ({ variable, reveal, line, ...l }: LayerInput): WallLayer => ({
  extendTop: 0,
  extendBottom: 0,
  ...l,
  ...(variable && variable !== 'none' ? { variable } : {}),
  ...(reveal && reveal !== 'auto' ? { reveal } : {}),
  ...(line && line !== 'none' ? { line } : {}),
});

/** Zadané vlastnosti vrstvy: `variable: 'none'`, `reveal: 'auto'` a `line: 'none'` příznak sejmou. */
export type LayerPatch = Partial<Omit<WallLayer, 'variable' | 'reveal' | 'line'>> & Flags;

/** Příznak zalomení do ostění po úpravě. */
function withReveal(l: WallLayer, reveal: Flags['reveal']): WallLayer {
  if (reveal === undefined) return l;
  const { reveal: _old, ...plain } = l;
  return reveal === 'auto' ? plain : { ...plain, reveal };
}

/** Čára vrstvy po úpravě. */
function withLine(l: WallLayer, line: Flags['line']): WallLayer {
  if (line === undefined) return l;
  const { line: _old, ...plain } = l;
  return line === 'none' ? plain : { ...plain, line };
}

/**
 * Vrstvy s upravenou vrstvou `index`. Proměnná vrstva každého druhu (spádová, vyrovnávací) je ve skladbě
 * jen jedna (plocha-strecha P1, P4; STAV-steny-tvar): stejný druh se ostatním vrstvám sejme.
 */
export function patchLayer(layers: readonly WallLayer[], index: number, patch: LayerPatch): WallLayer[] {
  const plain = ({ variable: _v, ...l }: WallLayer): WallLayer => l;
  const { variable, reveal, line, ...rest } = patch;
  return layers.map((l, i) => {
    if (i === index) {
      const next = withLine(withReveal({ ...l, ...rest }, reveal), line);
      if (variable === undefined) return next;
      return variable === 'none' ? plain(next) : { ...next, variable };
    }
    return variable && variable !== 'none' && l.variable === variable ? plain(l) : l;
  });
}

/** Skladba s novou vrstvou na místě `at`; proměnná vrstva stejného druhu se ostatním sejme. */
export function insertLayer(layers: readonly WallLayer[], at: number, input: LayerInput): WallLayer[] {
  const next = [...layers.slice(0, at), toLayer(input), ...layers.slice(at)];
  return input.variable ? patchLayer(next, at, { variable: input.variable }) : next;
}

/** Vrstvy nového typu; dvě proměnné vrstvy stejného druhu nejde spočítat, příkaz je odmítne. */
export function newLayers(inputs: readonly LayerInput[]): WallLayer[] {
  const kinds = inputs.flatMap((l) => (l.variable && l.variable !== 'none' ? [l.variable] : []));
  if (new Set(kinds).size < kinds.length)
    fail('invalid', 'Skladba může mít jen jednu proměnnou vrstvu každého druhu');
  return inputs.map(toLayer);
}

/** Pás typu podle indexu, nebo odmítnutí. */
export function bandOf(type: WallType, bandIndex = mainBandIndex(type)): HeightBand {
  return type.bands[bandIndex] ?? fail('not-found', `Typ ${type.name} nemá pás ${bandIndex}`);
}

/** Typ s upravenými vrstvami jednoho pásu. */
export function withLayers(type: WallType, bandIndex: number, layers: readonly WallLayer[]): WallType {
  bandOf(type, bandIndex);
  return { ...type, bands: type.bands.map((b, i) => (i === bandIndex ? { ...b, layers } : b)) };
}

/** Stěny s referenční čárou „líc jádra“ u typu bez jádra dostanou „líc“ (poloha se nemění: bez jádra je to totéž). */
export function normalizeRefLines(model: Model): Model {
  const fix = allWalls(model).filter((w) => {
    const t = model.wallTypes[w.typeId];
    return w.referenceLine === 'core-face' && t && !typeHasCore(t);
  });
  return fix.length
    ? putElements(
        model,
        fix.map((w) => ({ ...w, referenceLine: 'face' as const })),
      )
    : model;
}

/** Uloží typ: validace skladby a jedinečný název; stěny typu bez jádra přepne na líc. */
/** Volná značka typu: S1, S2… (první nepoužité číslo). */
export function freeMark(model: Model, except?: Id): string {
  const used = new Set(
    Object.values(model.wallTypes)
      .filter((t) => t.id !== except)
      .map((t) => t.mark),
  );
  let i = 1;
  while (used.has(`S${i}`)) i++;
  return `S${i}`;
}

/** Značka je prázdná nebo ji má jiný typ? */
const markClash = (model: Model, type: WallType) =>
  !type.mark || Object.values(model.wallTypes).some((t) => t.id !== type.id && t.mark === type.mark);

/** Uloží platný typ; chybějící nebo obsazená značka dostane volnou (plán stěn Z8). */
export function putValidType(model: Model, given: WallType): Model {
  const type = markClash(model, given) ? { ...given, mark: freeMark(model, given.id) } : given;
  const errors = wallTypeErrors(type, (id) => !!model.materials[id]);
  if (errors.length) fail('invalid', errors.join('; '));
  const clash = Object.values(model.wallTypes).find((t) => t.id !== type.id && t.name === type.name);
  if (clash) fail('invalid', `Typ „${type.name}“ už v projektu je`);
  const stored = storeTypeCompositions(model, type);
  return normalizeRefLines(syncTypes(putWallType(stored.model, stored.type)));
}

/** Volný název typu: „X“, jinak „X (2)“, „X (3)“… */
export function freeTypeName(model: Model, wanted: string, except?: Id): string {
  const names = Object.values(model.wallTypes)
    .filter((t) => t.id !== except)
    .map((t) => t.name);
  return uniqueName(names, wanted);
}
