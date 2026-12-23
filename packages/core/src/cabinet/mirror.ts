// Zrcadlení skříně (pravidla-interakce: Přesun a kopie; Revit: zrcadlení rodiny nábytku): přihrádky se
// zrcadlí spolu s dílci – sloupce v opačném pořadí, závěs jedněch dvířek na druhou stranu. Klíče dílců
// (`front:<přihrádka>:i`…) se přepíšou na zrcadlené cesty, aby zamčené a smazané dílce zůstaly u své
// přihrádky. Bez toho by první přestavba (změna rozměru, obsahu) vrátila původní stranu pantů.
import { mirrorDim } from './dim-keep.ts';
import type { GridPath } from '../panel-grid/types.ts';
import { cabinetBox } from './frame.ts';
import { rebuildCabinet, spacesOf } from './spaces.ts';
import type { FrontNode } from './front-grid.ts';
import type { Board, Cabinet, SpaceNode } from './types.ts';
import type { CabinetFitting } from './fittings.ts';

/** Strom přihrádek v zrcadle (levá ↔ pravá). */
export function mirrorSpaces<N extends SpaceNode | FrontNode>(n: N): N {
  if (n.kind !== 'split') {
    if (n.front !== 'door') return n;
    return { ...n, hinge: (n.hinge ?? 'left') === 'left' ? 'right' : 'left' };
  }
  const children = (n.children as N[]).map((x) => mirrorSpaces(x));
  return (
    n.dir === 'cols'
      ? { ...n, children: [...children].reverse(), sizes: [...n.sizes].reverse() }
      : { ...n, children }
  ) as N;
}

/** Cesta přihrádky v zrcadleném stromu (n = původní strom). */
function mirrorPath(n: SpaceNode | FrontNode, path: GridPath): number[] {
  const [i, ...rest] = path;
  if (i === undefined || n.kind !== 'split') return [];
  const child = n.children[i];
  const j = n.dir === 'cols' ? n.children.length - 1 - i : i;
  return child ? [j, ...mirrorPath(child, rest)] : [j];
}

function nodeOf(n: SpaceNode | FrontNode, path: readonly number[]): SpaceNode | FrontNode | undefined {
  let cur: SpaceNode | FrontNode | undefined = n;
  for (const i of path) cur = cur?.kind === 'split' ? cur.children[i] : undefined;
  return cur;
}

/** Klíč dílce `<druh>:<přihrádka>:<pořadí>…` po zrcadlení (pár dvířek a příčky sloupců v opačném pořadí). */
export function mirrorGen(spaces: SpaceNode, gen: string, faces?: FrontNode): string {
  const m = /^([a-z]+):([^:]+):(\d+)(.*)$/i.exec(gen);
  if (!m) return gen;
  const [, kind, k, idx, tail] = m as unknown as [string, string, string, string, string];
  // Korpus zásuvky z pole nezávislých čel: `drawer:f<pole>:…` (open.ts).
  const face = !!faces && (kind === 'face' || (kind === 'drawer' && k.startsWith('f')));
  const root = face && faces ? faces : spaces;
  const key = kind === 'drawer' && face ? k.slice(1) : k;
  const path = key === 'r' ? [] : key.split('.').map(Number);
  const node = nodeOf(root, path);
  let i = Number(idx);
  if ((kind === 'front' || kind === 'face') && node?.kind !== 'split' && node?.front === 'doors') i = 1 - i;
  if (kind === 'bar' && node?.kind === 'split' && node.dir === 'cols') i = node.children.length - 2 - i;
  const mk = (key === k ? '' : 'f') + (mirrorPath(root, path).join('.') || 'r');
  return `${kind}:${mk}:${i}${tail}`;
}

/** Čalounění v zrcadle: bok na druhou stranu, odsazení zleva a zprava se prohodí (STAV-calouneni 2). */
function mirrorUpholstery(x: CabinetFitting): CabinetFitting {
  if (x.kind !== 'upholstery') return x;
  const side = x.side === 'left' ? 'right' : x.side === 'right' ? 'left' : x.side;
  const { left, right, ...rest } = x.inset ?? {};
  const inset = { ...rest, ...(right && { left: right }), ...(left && { right: left }) };
  return { ...x, ...(side && { side }), ...(x.inset && { inset }) };
}

/**
 * Zrcadlená skříň z dílců už překlopených v ose x (`boards`): přihrádky zrcadlí, klíče dílců přepíše
 * a skříň přestaví; řez editoru a vlastní kóty čela a půdorysu se překlopí také.
 */
export function mirroredCabinet(c: Cabinet, boards: readonly Board[]): Cabinet {
  const box = cabinetBox(c);
  const flipX = (x: number) => 2 * box.x + box.dx - x;
  const dims = c.dims?.map((d) => mirrorDim(d, flipX));
  const out: Cabinet = {
    ...c,
    boards,
    ...(c.editorCut !== undefined && { editorCut: box.dx - c.editorCut }),
    ...(dims && { dims }),
    ...(c.fittings && { fittings: c.fittings.map(mirrorUpholstery) }),
  };
  if (!c.corpus) return out;
  const root = spacesOf(c);
  const gen = (g: string) => mirrorGen(root, g, c.fronts);
  const renamed: Cabinet = {
    ...out,
    ...(c.fronts && { fronts: mirrorSpaces(c.fronts) }),
    boards: boards.map((b) => (b.gen ? { ...b, gen: gen(b.gen) } : b)),
    ...(c.removed && { removed: c.removed.map(gen) }),
  };
  return rebuildCabinet(renamed, c.corpus, mirrorSpaces(root));
}
