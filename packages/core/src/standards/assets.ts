// Loga převzatá jen kvůli typu skříně (atyp A6), který se nakonec nepřevzal: do projektu nepatří.
import { assetUsers } from '../commands/cabinet/asset.ts';
import type { DefinitionImport } from '../clipboard/definitions.ts';
import { omitIds } from '../model/update.ts';

/** Výsledek přenosu bez nových log, která si nikdo nevybral (`picked`) a nic je nepoužívá. */
export function withoutIdleAssets(r: DefinitionImport, picked: ReadonlySet<string>): DefinitionImport {
  const idle = r.uses.filter(
    (u) =>
      u.part === 'assets' &&
      (u.action === 'add' || u.action === 'rename') &&
      !picked.has(`assets/${u.sourceId}`) &&
      !assetUsers(r.model, u.targetId).length,
  );
  if (!idle.length) return r;
  const ids = new Set(idle.map((u) => u.targetId));
  return {
    ...r,
    model: { ...r.model, assets: omitIds(r.model.assets, ids) },
    added: r.added.filter((id) => !ids.has(id)),
    uses: r.uses.filter((u) => !idle.includes(u)),
  };
}
