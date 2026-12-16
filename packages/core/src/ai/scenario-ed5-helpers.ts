// Společné části AI scénářů profilu ED5 (testy): řádky dotazů profile.list a draft.list, kresba do bloku.
import { must, start } from './scenario-helpers.ts';

export type P = { x: number; y: number };
interface Row {
  id: string;
  kind: string;
  owner: { kind: string; blockId?: string };
  shape: { kind: string; path?: { points: P[]; bulges: number[] }; center?: P; radius?: number };
  value?: number;
}
interface Check {
  ok: boolean;
  pending?: boolean;
  issues?: { message: string; at?: P }[];
}
interface Detail {
  id: string;
  kind: string;
  blockId?: string;
  width: number;
  height: number;
  area: number;
  contour: { points: P[]; holes?: unknown[] };
  origin: P;
  check?: Check;
}

export const E = 'navrh-editor-2d-2 / ED5';

export function setup() {
  const c = start();
  const profile = (id: string) =>
    must(c.ai.call<{ profile?: Detail }>('profile.list', { profileId: id }).profile);
  const drafts = (blockId: string) =>
    c.ai.call<Row[]>('draft.list').filter((d) => d.owner.kind === 'block' && d.owner.blockId === blockId);
  const create = (blockId: string, shape: unknown) =>
    must(c.ai.call<string[]>('draft.create', { blockId, shape, pen: null, lineType: null, color: null })[0]);
  const error = (name: string, args: unknown) => c.ai.raw(name, args).error?.message ?? '';
  return { ...c, profile, drafts, create, error };
}

export const line = (a: P, b: P) => ({ kind: 'line', a, b });
export const two = (a: string[]) => [must(a[0]), must(a[1])] as const;
