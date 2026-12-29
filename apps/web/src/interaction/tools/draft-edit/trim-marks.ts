// Náhled Oříznout / Prodloužit (připomínka uživatele 2026-12-16; AutoCAD TRIM / EXTEND): při najetí se zvýrazní
// jen kus, který zmizí (Oříznout), nebo nový kus (Prodloužit), ne celá čára. Kus počítá jádro dotazem
// element.trimTarget / element.extendTarget (stejný výsledek jako příkaz, základ 6).
import type { DraftItem, DraftShape, Id, Model } from '@bim-light/core';
import type { Session } from '../../../session/session.ts';
import type { EditCmd } from './op-types.ts';

const QUERY: Readonly<Record<string, string>> = {
  'element.trim': 'element.trimTarget',
  'element.extend': 'element.extendTarget',
};

let cache: { model: Model; key: string; shapes: readonly DraftShape[] } | null = null;

/** Kusy ke zvýraznění pro čekající příkaz; null = příkaz není Oříznout / Prodloužit (náhled jako dřív). */
export function trimMarks(s: Session, c: EditCmd | null): readonly DraftShape[] | null {
  const q = c && QUERY[c.name];
  if (!c || !q) return null;
  const key = `${q}:${JSON.stringify(c.params)}`;
  if (cache?.model === s.model && cache.key === key) return cache.shapes;
  const r = s.editor.query(q, c.params);
  const d = (r.ok ? r.data : null) as { removed?: DraftShape[]; added?: DraftShape } | null;
  const shapes = d?.removed ?? (d?.added ? [d.added] : []);
  cache = { model: s.model, key, shapes };
  return shapes;
}

/** Zvýrazněná kresba: místo celé položky pod kurzorem jen kusy (se stejnými vlastnostmi čáry). */
export function withMarks(marked: readonly DraftItem[], id: string | null, shapes: readonly DraftShape[]) {
  const item = marked.find((d) => d.id === id);
  if (!item) return [...marked];
  return [...marked.filter((d) => d.id !== id), ...shapes.map((shape) => ({ ...item, shape }))];
}

/**
 * Půdorys (zvýraznění podle id): model s dočasnými položkami kusů (vlastnosti čáry z položky `id`) a jejich id
 * ke zvýraznění; nic se neukládá (náhled nástroje Prodloužit / Oříznout prvků).
 */
export function markModel(m: Model, id: Id, shapes: readonly DraftShape[]): { model: Model; ids: Id[] } {
  const item = m.drafts[id];
  if (!item) return { model: m, ids: [] };
  const ids = shapes.map((_, i) => `${id}~kus${i}`);
  const extra = Object.fromEntries(shapes.map((shape, i) => [ids[i], { ...item, id: ids[i], shape }]));
  return { model: { ...m, drafts: { ...m.drafts, ...extra } }, ids };
}
