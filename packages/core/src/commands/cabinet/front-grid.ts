// Mřížka nezávislých čel v příkazech (atyp A2, Rozhodl Code 7): změna stromu čel a přestavba dílců.
// Pole menší než 50 mm a zásuvky nižší než 80 mm příkaz odmítne; nesoulad s vnitřkem jen ohlásí (notes).
import { MIN_DRAWER, MIN_SPACE, rebuildCabinet, spacesOf } from '../../cabinet/spaces.ts';
import { drawerCount, lowestDrawer } from '../../cabinet/drawers.ts';
import { frontProblems } from '../../cabinet/front-checks.ts';
import { laidFronts, type FrontNode } from '../../cabinet/front-grid.ts';
import { roleThickness } from '../../cabinet/roles.ts';
import type { Cabinet } from '../../cabinet/types.ts';
import type { Id } from '../../ids/index.ts';
import type { Model } from '../../model/types.ts';
import { GridPathError } from '../../panel-grid/edit.ts';
import type { JsonSchema } from '../schema.ts';
import { fail, type CommandResult } from '../types.ts';
import { cabinetOf, corpusOf, putCabinet } from './shared.ts';

export const FRONT_PATH: JsonSchema = {
  type: 'array',
  items: { type: 'integer', minimum: 0 },
  description: 'cesta k poli čel: indexy dílů od kořene ([] = celé čelo; cabinet.fronts ukáže cesty)',
};

/** Chyba mřížky čel (pole se nevejdou); null = v pořádku. */
export function facesProblem(c: Cabinet, faces: FrontNode): string | null {
  if (!c.corpus) return 'Skříň nemá korpus – nezávislá čela jdou jen ve skříni z pomůcky korpus';
  const cells = laidFronts(c.corpus, roleThickness(c.roles, 'carcass'), faces).panels;
  const name = (p: readonly number[]) => `Čelo ${p.map((i) => i + 1).join('.') || '1'}`;
  const small = cells.find((x) => x.rect.x1 - x.rect.x0 < MIN_SPACE || x.rect.z1 - x.rect.z0 < MIN_SPACE);
  if (small) return `${name(small.path)} by bylo menší než ${MIN_SPACE} mm – čela se nevejdou`;
  const low = cells.find(
    (x) => x.panel.front === 'drawers' && lowestDrawer(x.panel, x.rect.z0, x.rect.z1) < MIN_DRAWER,
  );
  if (low)
    return `${name(low.path)}: ${drawerCount(low.panel)} zásuvek se do výšky nevejde (aspoň ${MIN_DRAWER} mm)`;
  return null;
}

/** Pole čel na cestě klíče `face:<pole>:…` / `drawer:f<pole>:…` (JSON listu, jinak null). */
function cellKey(n: FrontNode | undefined, k: string): string | null {
  const path = k === 'r' ? [] : k.split('.').map(Number);
  let cur = n;
  for (const i of path) cur = cur?.kind === 'split' ? cur.children[i] : undefined;
  return cur && cur.kind !== 'split' ? JSON.stringify(cur) : null;
}

/** Smazaný dílec čela zůstane smazaný, dokud jeho pole stojí beze změny obsahu (jiná pole se mění). */
function keepRemoved(g: string, was: FrontNode | undefined, now: FrontNode | undefined): boolean {
  const m = /^(face|drawer):(f?)([^:]+):/.exec(g);
  if (!m || (m[1] === 'drawer' && !m[2])) return true;
  const k = m[3] as string;
  const old = cellKey(was, k);
  return old !== null && old === cellKey(now, k);
}

/** Skříň s novou mřížkou čel (undefined = čela z přihrádek) a přestavěnými dílci. */
export function withFaces(c: Cabinet, faces: FrontNode | undefined): Cabinet {
  if (!c.corpus) fail('invalid', 'Skříň nemá korpus – nezávislá čela jdou jen ve skříni z pomůcky korpus');
  const why = faces && facesProblem(c, faces);
  if (why) fail('invalid', why);
  const base = { ...c, removed: (c.removed ?? []).filter((g) => keepRemoved(g, c.fronts, faces)) };
  const next = faces ? { ...base, fronts: faces } : (({ fronts: _f, ...x }) => x)(base);
  return rebuildCabinet(next, c.corpus, spacesOf(c));
}

/** Výsledek s hláškami nesouladu čel s vnitřkem (nezakazuje se). */
export function withNotes(model: Model, id: Id): CommandResult {
  const notes = frontProblems(cabinetOf(model, id));
  return notes.length ? { model, notes } : { model };
}

/** Změna stromu nezávislých čel skříně (bez nich chyba s radou). */
export function changeFronts(
  model: Model,
  id: Id,
  fn: (n: FrontNode, c: Cabinet) => FrontNode,
): CommandResult {
  const c = corpusOf(model, id);
  if (!c.fronts)
    fail('invalid', 'Skříň má čela podle přihrádek – zapni nezávislá čela (cabinet.setFrontsIndependent)');
  try {
    return withNotes(putCabinet(model, withFaces(c, fn(c.fronts, c))), id);
  } catch (e) {
    if (e instanceof GridPathError) fail('invalid', e.message);
    throw e;
  }
}
