// Stav úprav členění v okně Editor typů: nástroj, vybrané pole a rozepsané velikosti při tahu. Model mění jen
// příkazy; stav patří otevřenému typu.
import { nodeAt, type GridNode, type GridPath, type WindowType } from '@bim-light/core';
import { useState } from 'preact/hooks';
import type { Session } from '../../../../session/session.ts';
import type { Sizes, SplitTool } from './divide.ts';

export type GridTool = 'select' | SplitTool;

export interface GridDraft {
  readonly path: GridPath;
  readonly sizes: Sizes;
}

export interface GridEdit {
  readonly tool: GridTool;
  /** Vybrané pole – vždy platná cesta k poli typu. */
  readonly path: GridPath;
  readonly setTool: (t: GridTool) => void;
  readonly pick: (path: GridPath) => void;
  readonly draft: GridDraft | null;
  readonly setDraft: (d: GridDraft | null) => void;
}

/** Pole na cestě; po zrušení nebo rozdělení (i přes Zpět) první pole nejbližšího uzlu, který zbyl. */
export function panelPath(grid: GridNode, path: GridPath): GridPath {
  const out: number[] = [];
  let n = grid;
  for (const i of path) {
    const next = n.kind === 'split' ? n.children[i] : undefined;
    if (!next) break;
    out.push(i);
    n = next;
  }
  while (n.kind === 'split') {
    out.push(0);
    n = n.children[0] as GridNode;
  }
  return out;
}

/** Dělení, ve kterém pole leží (null = typ s jedním polem). */
export function splitAround(grid: GridNode, path: GridPath) {
  if (!path.length) return null;
  const at = path.slice(0, -1);
  const n = nodeAt(grid, at);
  return n.kind === 'split' ? { path: at, node: n } : null;
}

/** Nejbližší vyšší dělení v druhém směru: u sloupků pod nadsvětlíkem dává výšku pole, u příčky v křídle šířku. */
export function splitAcross(grid: GridNode, path: GridPath): GridPath | null {
  const own = splitAround(grid, path);
  for (let at = own?.path ?? []; at.length;) {
    at = at.slice(0, -1);
    const n = nodeAt(grid, at);
    if (n.kind === 'split' && n.dir !== own?.node.dir) return at;
  }
  return null;
}

export function useGridEdit(t: WindowType | undefined): GridEdit {
  const [tool, setTool] = useState<GridTool>('select');
  const [picked, setPicked] = useState<{ id: string; path: GridPath } | null>(null);
  const [draft, setDraft] = useState<GridDraft | null>(null);
  const path = t && picked?.id === t.id ? picked.path : [];
  return {
    tool,
    setTool,
    path: t ? panelPath(t.grid, path) : [],
    pick: (p) => setPicked(t ? { id: t.id, path: p } : null),
    draft,
    setDraft,
  };
}

/** Příkaz nad členěním typu; vrací, zda prošel. */
export const runGrid = (s: Session, t: WindowType, name: string, p: object): boolean =>
  s.run(`windowType.${name}`, { typeId: t.id, ...p }).ok;
