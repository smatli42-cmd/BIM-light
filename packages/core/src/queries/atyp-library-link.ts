// Dotazy A5b-2 knihovny nábytku (maketa docs/maketa-moje-atypy.md body 6–9): stav vložené kopie, co změní
// aktualizace, kopie položky ve výkresu a import souboru knihovny s volbami Nahradit / Ponechat obě / Přeskočit.
import { atypDiff } from '../atyp-library/diff.ts';
import { parseAtypEntry, parseAtypLibrary, libraryObject } from '../atyp-library/file.ts';
import { IMPORT_CHOICES, applyImport, importPlan, type ImportPick } from '../atyp-library/import.ts';
import { atypCopies, atypLinkState, linkOf } from '../atyp-library/link-state.ts';
import { entryOfItem } from '../atyp-library/project.ts';
import { ATYP_LIBRARY_FORMAT } from '../atyp-library/types.ts';
import { S, type JsonSchema } from '../commands/schema.ts';
import { fail } from '../commands/types.ts';
import { createGlobalId, type Id } from '../ids/index.ts';
import { defineQuery } from './types.ts';

const GROUP = 'Nábytek';
const ENTRY: JsonSchema = {
  type: 'object',
  description: 'položka knihovny Moje atypy (obsah souboru .json)',
};
const LIBRARY: JsonSchema = {
  oneOf: [{ type: 'object' }, { type: 'array', items: { type: 'object' } }],
  description: 'obsah souboru knihovny Moje atypy, jedna položka nebo pole položek',
};

const libraryOf = (input: unknown) =>
  parseAtypLibrary(Array.isArray(input) ? { format: ATYP_LIBRARY_FORMAT, entries: input } : input);

function entryOf(input: unknown) {
  const r = parseAtypEntry(input);
  return r.ok ? r.entry : fail('invalid-params', r.error);
}

export const atypLibraryLinkState = defineQuery<{ id: Id; version?: number }, unknown>({
  name: 'atypLibrary.linkState',
  label: 'Stav kopie z knihovny',
  description:
    'Stav vložené kopie (atyp nebo sestava id) proti knihovně Moje atypy: version = verze položky ' +
    'v knihovně (chybí = podle Moje atypy v projektu; není-li ani tam, položka v knihovně už není). state: ok (shodná), newer (knihovna má novější – ' +
    'atypLibrary.diff, atypLibrary.update), edited (upraveno v projektu podle otisku obsahu – uložit ' +
    'jako novou verzi, nebo Vrátit = atypLibrary.update stejnou verzí), both (obojí), gone (Uložit znovu ' +
    'nebo atypLibrary.unlink). null = prvek nemá odkaz. Model nemění.',
  group: GROUP,
  params: S.object(
    { id: S.id, version: S.number('verze položky v knihovně; chybí = podle projektu', { minimum: 1 }) },
    ['id'],
  ),
  examples: [{ id: 'CABINET_ID', version: 2 }],
  run(m, p) {
    if (!m.cabinets[p.id] && !m.furnitureAssemblies[p.id]) fail('not-found', `Prvek ${p.id} neexistuje`);
    const own = m.atypLibrary[linkOf(m, p.id)?.itemId ?? ''];
    return atypLinkState(m, p.id, p.version ?? own?.version);
  },
});

export const atypLibraryDiff = defineQuery<{ id: Id; entry?: unknown }, unknown>({
  name: 'atypLibrary.diff',
  label: 'Co se změní',
  description:
    'Co změní aktualizace kopie id na položku entry z knihovny (chybí = položka projektu, na kterou odkazuje) (dialog Co se změní): from / to (verze), ' +
    'changes (kind edit / add / remove / warn a text – změněné kusy, nové a ubývající kusy a spotřebiče, ' +
    'změna šířky „zkontroluj místo u stěny“), changed (indexy změněných kusů náhledu), width a keeps ' +
    '(co zůstane). Další kopie téže položky dá atypLibrary.copies. Model nemění.',
  group: GROUP,
  params: S.object({ id: S.id, entry: ENTRY }, ['id']),
  examples: [{ id: 'ASSEMBLY_ID', entry: { format: 'bim-light-atyp' } }],
  run(m, p) {
    if (p.entry !== undefined) return atypDiff(m, p.id, entryOf(p.entry));
    const own = m.atypLibrary[linkOf(m, p.id)?.itemId ?? ''];
    if (!own) return fail('invalid-params', 'entry: položka v projektu není, předej ji celou');
    const r = entryOfItem(own);
    return r.ok ? atypDiff(m, p.id, r.entry) : fail('invalid', r.error);
  },
});

export const atypLibraryCopies = defineQuery<{ itemId: string }, unknown>({
  name: 'atypLibrary.copies',
  label: 'Kopie položky ve výkresu',
  description:
    'Kopie položky knihovny itemId ve výkresu (panel Položka: ve výkresu N×, Starší verze, Vybrat ve ' +
    'výkresu): pole { id, mark, version, edited } podle označení. Starší kopie = version menší než ' +
    'verze v knihovně. Model nemění.',
  group: GROUP,
  params: S.object({ itemId: { type: 'string', description: 'id položky v knihovně' } }, ['itemId']),
  examples: [{ itemId: 'ITEM_ID' }],
  run: (m, p) => atypCopies(m, p.itemId),
});

interface ImportParams {
  library: unknown;
  incoming: unknown;
  picks?: Record<string, ImportPick>;
  apply?: boolean;
}

export const atypLibraryImport = defineQuery<ImportParams, unknown>({
  name: 'atypLibrary.import',
  label: 'Import do knihovny nábytku',
  description:
    'Import souboru knihovny (incoming) do knihovny Moje atypy (library). Bez apply vrátí plán: rows ' +
    '{ id, name, kind, category, version, status new / newer / same / older, have = verze v knihovně, ' +
    'choice = výchozí volba }. S apply: true provede import podle picks (podle id položky souboru: choice ' +
    `${IMPORT_CHOICES.join(' / ')} = Nahradit / Ponechat obě / Přeskočit, category) a vrátí nový obsah ` +
    'souboru knihovny (aplikace ho zapíše) a souhrn added / replaced / skipped. Model nemění.',
  group: GROUP,
  params: S.object(
    {
      library: LIBRARY,
      incoming: LIBRARY,
      picks: { type: 'object', description: 'volby podle id položky: { choice, category }' },
      apply: { type: 'boolean', description: 'provést import (výchozí jen plán)' },
    },
    ['library', 'incoming'],
  ),
  examples: [{ library: [], incoming: [] }],
  run(_m, p) {
    const lib = libraryOf(p.library);
    const inc = libraryOf(p.incoming);
    if (!p.apply) return { rows: importPlan(lib, inc.entries), broken: inc.broken };
    const r = applyImport(lib, inc.entries, p.picks ?? {}, () => createGlobalId(), inc.categories);
    const { entries, categories } = r.library;
    return {
      library: libraryObject(entries, categories),
      added: r.added,
      replaced: r.replaced,
      skipped: r.skipped,
    };
  },
});

export const ATYP_LIBRARY_LINK_QUERIES = [
  atypLibraryLinkState,
  atypLibraryDiff,
  atypLibraryCopies,
  atypLibraryImport,
] as const;
