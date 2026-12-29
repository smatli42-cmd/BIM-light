// Osiřelé odkazy po smazání: id zaniklého záznamu nesmí zůstat nikde v modelu – v hodnotě, v klíči ani uvnitř složeného
// odkazu (`stěna:strana`). Nezávislé na kontrole celistvosti, která zná jen vyjmenovaná pole.
import { createCoreRegistry } from '../../commands/all.ts';
import { Editor } from '../../commands/editor.ts';
import type { Model } from '../../model/types.ts';
import { allItems } from '../../rules/items.ts';
import { pickIdsOf } from '../../selection/keys.ts';
import { stepIds } from './run.ts';

const REGISTRY = createCoreRegistry();
const ID = /[0-9A-Za-z_$]{22}/g;

/**
 * Odkazy, které po smazání zůstávají schválně: kresba na listu ukáže „chybí pohled“ (navrh-vykresove-listy 3.5),
 * popiska kusu nábytku drží poslední text (I1c), vikýř si pamatuje odebrané díly, filtr výkazu je jen varování;
 * výkres obkladu smazanou stěnu ohlásí a dělicí čára od smazaného otvoru zmizí (navrh-deleni-ploch).
 */
const KEPT = [
  /^sheets\.\*\.drawings\.\*\.source\.id$/,
  /^drafts\.\*\.shape\.link\.elementId$/,
  /^dormers\.\*\.removed\.\*$/,
  /^schedules\.\*\.filter\./,
  /^roomElevations\.\*\.(face|hidden)/,
  /\.divisions\..*\.from$/,
  /^stairs\.\*\.steps\..*\.shapeId$/,
];

const recordIds = (m: Model): Set<string> =>
  new Set(
    Object.values(m).flatMap((part: unknown) =>
      part && typeof part === 'object' && !Array.isArray(part)
        ? Object.keys(part).filter((k) => k.length === 22)
        : [],
    ),
  );

function paths(v: unknown, gone: ReadonlySet<string>, at: string): string[] {
  const hit = (s: string) => (s.match(ID) ?? []).some((id) => gone.has(id));
  if (typeof v === 'string') return hit(v) ? [at] : [];
  if (!v || typeof v !== 'object') return [];
  return Object.entries(v).flatMap(([k, x]) => {
    const next = `${at}${at && '.'}${Array.isArray(v) || k.match(ID) ? '*' : k}`;
    return [...(hit(k) ? [`${next} (klíč)`] : []), ...paths(x, gone, next)];
  });
}

/** Místa v modelu, kde zůstal odkaz na záznam, který po změně zanikl. */
export function orphans(before: Model, after: Model): string[] {
  const now = recordIds(after);
  const gone = new Set([...recordIds(before)].filter((id) => !now.has(id)));
  return [...new Set(paths(after, gone, ''))].filter((p) => !KEPT.some((k) => k.test(p)));
}

/** Smaže po jednom několik prvků každého druhu; vrátí osiřelé odkazy a pády. */
export function removalProblems(m: Model, perKind: number): string[] {
  const kinds = new Map<string, string[]>();
  for (const it of allItems(m)) kinds.set(it.kind, [...(kinds.get(it.kind) ?? []), it.id]);
  return [...kinds].flatMap(([kind, ids]) => {
    const step = Math.max(1, Math.floor(ids.length / perKind));
    return ids
      .filter((_, i) => i % step === 0)
      .flatMap((id) => {
        const e = new Editor(m, { registry: REGISTRY, newId: stepIds(5) });
        const r = e.execute('selection.delete', pickIdsOf(m, [id]));
        return r.ok ? orphans(m, e.model).map((p) => `${kind} ${id}: ${p}`) : [];
      });
  });
}
