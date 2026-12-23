// Pomůcky testů knihovny atypů: uložení do paměťové knihovny a zkušební skříňka.
import { project, errors, type Project } from '../clipboard/testing.ts';
import { entryObject } from './file.ts';
import { AtypLibraryStore } from './store.ts';
import type { AtypEntry, AtypKind } from './types.ts';
import type { Id } from '../ids/index.ts';
import { MemoryPlatform } from '../persistence/memory-platform.ts';
export { project, errors, type Project, type Id, type AtypEntry, type AtypKind };
export const asJson = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
export const lib = () => new AtypLibraryStore(new MemoryPlatform(() => new Date('2026-12-24T10:00:00Z')));
export async function save(p: Project, store: AtypLibraryStore, id: Id, name: string, replaceId?: string) {
  const r = asJson(p.query<{ kind: AtypKind; package: AtypEntry['package'] }>('atypLibrary.pack', { id }));
  const e = await store.save(r.package, { name, kind: r.kind, ...(replaceId && { replaceId }) });
  p.run('atypLibrary.save', { id, itemId: e.id, name: e.name, version: e.version });
  return asJson(entryObject(e));
}
export const box = (p: Project, x: number, extra: Record<string, unknown> = {}) =>
  p.run('cabinet.create', {
    storeyId: p.storeyId,
    point: { x, y: 0 },
    width: 600,
    height: 870,
    depth: 600,
    plinth: 100,
    ...extra,
  })[0] as Id;
