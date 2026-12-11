// Zrcadlení skříně (pravidla-interakce: Přesun a kopie; Revit: zrcadlení rodiny nábytku): přihrádky se
// zrcadlí spolu s dílci – sloupce v opačném pořadí, závěs jedněch dvířek na druhou stranu. Klíče dílců
// (`front:<přihrádka>:i`…) se přepíšou na zrcadlené cesty, aby zamčené a smazané dílce zůstaly u své
// přihrádky. Bez toho by první přestavba (změna rozměru, obsahu) vrátila původní stranu pantů.
import type { GridPath } from '../panel-grid/types.ts';
import { cabinetBox } from './frame.ts';
import { rebuildCabinet, spacesOf } from './spaces.ts';
import type { Board, Cabinet, SpaceNode } from './types.ts';

/** Strom přihrádek v zrcadle (levá ↔ pravá). */
export function mirrorSpaces(n: SpaceNode): SpaceNode {
  if (n.kind !== 'split') {
    if (n.front !== 'door') return n;
    return { ...n, hinge: (n.hinge ?? 'left') === 'left' ? 'right' : 'left' };
  }
  const children = n.children.map(mirrorSpaces);
  return n.dir === 'cols'
    ? { ...n, children: [...children].reverse(), sizes: [...n.sizes].reverse() }
    : { ...n, children };
}

/** Cesta přihrádky v zrcadleném stromu (n = původní strom). */
function mirrorPath(n: SpaceNode, path: GridPath): number[] {
  const [i, ...rest] = path;
  if (i === undefined || n.kind !== 'split') return [];
  const child = n.children[i];
  const j = n.dir === 'cols' ? n.children.length - 1 - i : i;
  return child ? [j, ...mirrorPath(child, rest)] : [j];
}

function nodeOf(n: SpaceNode, path: readonly number[]): SpaceNode | undefined {
  let cur: SpaceNode | undefined = n;
  for (const i of path) cur = cur?.kind === 'split' ? cur.children[i] : undefined;
  return cur;
}

/** Klíč dílce `<druh>:<přihrádka>:<pořadí>…` po zrcadlení (pár dvířek a příčky sloupců v opačném pořadí). */
export function mirrorGen(root: SpaceNode, gen: string): string {
  const m = /^([a-z]+):([^:]+):(\d+)(.*)$/i.exec(gen);
  if (!m) return gen;
  const [, kind, k, idx, tail] = m as unknown as [string, string, string, string, string];
  const path = k === 'r' ? [] : k.split('.').map(Number);
  const node = nodeOf(root, path);
  let i = Number(idx);
  if (kind === 'front' && node?.kind !== 'split' && node?.front === 'doors') i = 1 - i;
  if (kind === 'bar' && node?.kind === 'split' && node.dir === 'cols') i = node.children.length - 2 - i;
  const mk = mirrorPath(root, path).join('.') || 'r';
  return `${kind}:${mk}:${i}${tail}`;
}

/**
 * Zrcadlená skříň z dílců už překlopených v ose x (`boards`): přihrádky zrcadlí, klíče dílců přepíše
 * a skříň přestaví; řez editoru a vlastní kóty čela a půdorysu se překlopí také.
 */
export function mirroredCabinet(c: Cabinet, boards: readonly Board[]): Cabinet {
  const box = cabinetBox(c);
  const flipX = (x: number) => 2 * box.x + box.dx - x;
  const dims = c.dims?.map((d) =>
    d.view === 'section' ? d : { ...d, a: { ...d.a, x: flipX(d.a.x) }, b: { ...d.b, x: flipX(d.b.x) } },
  );
  const out: Cabinet = {
    ...c,
    boards,
    ...(c.editorCut !== undefined && { editorCut: box.dx - c.editorCut }),
    ...(dims && { dims }),
  };
  if (!c.corpus) return out;
  const root = spacesOf(c);
  const gen = (g: string) => mirrorGen(root, g);
  const renamed: Cabinet = {
    ...out,
    boards: boards.map((b) => (b.gen ? { ...b, gen: gen(b.gen) } : b)),
    ...(c.removed && { removed: c.removed.map(gen) }),
  };
  return rebuildCabinet(renamed, c.corpus, mirrorSpaces(root));
}
