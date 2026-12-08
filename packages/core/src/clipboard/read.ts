// Načtení balíčku schránky (soubor, schránka prohlížeče, parametr příkazu): kontrola tvaru a migrace modelu
// balíčku stejnými kroky jako projekt (základ 9). Po migraci se balíček sestaví znovu z výběru – definice, které
// migrace přidala a nikdo je nepoužívá, do cílového projektu nejdou.
import { fail } from '../commands/types.ts';
import { withAllParts } from '../integrity/check-structure.ts';
import { SCHEMA_VERSION, type Model } from '../model/types.ts';
import { migrate } from '../persistence/migrate.ts';
import { PROJECT_MIGRATIONS } from '../persistence/migrations.ts';
import { packSelection } from './pack.ts';
import { CLIP_FORMAT, type ClipPackage } from './types.ts';

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

/** Id výběru jsou seznamy záznamů balíčku a základní bod je číslo – jinak by vložení spadlo nebo ujelo (NaN). */
function consistent(pkg: ClipPackage, model: Model): boolean {
  const parts = Object.values(model).filter(isRecord);
  const known = (id: unknown) => typeof id === 'string' && parts.some((p) => isRecord(p[id]));
  const ids = Object.values(pkg.selection as Record<string, unknown>);
  return (
    Number.isFinite(pkg.base.x) &&
    Number.isFinite(pkg.base.y) &&
    isRecord(pkg.source) &&
    typeof pkg.source.projectName === 'string' &&
    ids.every((list) => list === undefined || (Array.isArray(list) && list.every(known)))
  );
}

/** Balíček z textu JSON nebo z objektu; chyba = odmítnutí s hláškou (příkaz nic nezmění). */
export function readClipPackage(input: unknown): ClipPackage {
  let raw = input;
  if (typeof input === 'string') {
    try {
      raw = JSON.parse(input);
    } catch {
      fail('invalid-params', 'Schránka neobsahuje výběr z BIM-light (není to JSON)');
    }
  }
  if (!isRecord(raw) || raw['format'] !== CLIP_FORMAT)
    fail('invalid-params', 'Schránka neobsahuje výběr z BIM-light');
  const pkg = raw as unknown as ClipPackage;
  if (
    !isRecord(pkg.model) ||
    !isRecord(pkg.selection) ||
    !isRecord(pkg.base) ||
    typeof pkg.storeyId !== 'string'
  )
    fail('invalid-params', 'Výběr ve schránce je poškozený');
  let r: ReturnType<typeof migrate>;
  try {
    r = migrate(
      JSON.parse(JSON.stringify(pkg.model)) as Record<string, unknown>,
      SCHEMA_VERSION,
      PROJECT_MIGRATIONS,
    );
  } catch (e) {
    return fail(
      'invalid',
      `Převod výběru na novou verzi selhal (${e instanceof Error ? e.message : String(e)})`,
    );
  }
  if (!r.ok) fail('invalid', r.error.replace('Soubor', 'Výběr'));
  const model = withAllParts(r.data as unknown as Model).model;
  if (!consistent(pkg, model)) fail('invalid-params', 'Výběr ve schránce je poškozený');
  if (!r.applied.length) return { ...pkg, model };
  const again = packSelection(model, pkg.selection);
  return { ...again, source: pkg.source, base: pkg.base };
}
