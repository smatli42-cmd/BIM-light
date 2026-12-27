// Loga převzatých typů skříní (atyp A6): soubor není samostatná položka nastavení, jde se svým typem.
import type { Asset } from '../asset/index.ts';
import { assetUsers } from '../commands/cabinet/asset.ts';
import type { Id, IdGenerator } from '../ids/index.ts';
import type { Model } from '../model/types.ts';

const same = (a: Asset, b: Asset) => JSON.stringify({ ...a, id: '' }) === JSON.stringify({ ...b, id: '' });

/** Cíl doplněný o soubory balíčku a jejich id v cíli; stejný soubor se nepřidá podruhé. */
export function withAssets(
  target: Model,
  pkg: Model,
  newId: IdGenerator,
): { model: Model; map: Map<Id, Id> } {
  const map = new Map<Id, Id>();
  const assets: Record<Id, Asset> = { ...target.assets };
  for (const a of Object.values(pkg.assets ?? {})) {
    const have = Object.values(assets).find((x) => x.name === a.name && x.width === a.width && same(x, a));
    const id = have?.id ?? (assets[a.id] ? newId() : a.id);
    assets[id] ??= { ...a, id };
    map.set(a.id, id);
  }
  return { model: map.size ? { ...target, assets } : target, map };
}

/** Bez nově přidaných souborů, které nakonec nikdo nepoužil (typ se nepřevzal). */
export function withoutIdle(m: Model, before: Model): Model {
  const idle = Object.keys(m.assets).filter((id) => !before.assets[id] && !assetUsers(m, id).length);
  if (!idle.length) return m;
  return { ...m, assets: Object.fromEntries(Object.entries(m.assets).filter(([id]) => !idle.includes(id))) };
}
