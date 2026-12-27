// Zrcadlení skříně (pravidla-interakce: Přesun a kopie; Revit: zrcadlení rodiny nábytku): přihrádky se
// zrcadlí spolu s dílci – sloupce v opačném pořadí, závěs jedněch dvířek na druhou stranu. Klíče dílců
// (`front:<přihrádka>:i`…) se přepíšou na zrcadlené cesty, aby zamčené a smazané dílce zůstaly u své
// přihrádky. Bez toho by první přestavba (změna rozměru, obsahu) vrátila původní stranu pantů.
import { mirrorDim } from './dim-keep.ts';
import type { GridPath } from '../panel-grid/types.ts';
import type { CabinetFitting } from './fittings.ts';
import { editorCutLook } from './editor-cut.ts';
import { cabinetBox } from './frame.ts';
import {
  mirrorBentBoard,
  mirrorBoard,
  mirrorPartGen,
  mirrorProfilePart,
  mirrorSlats,
  mirrorTable,
  type FlipX,
} from './mirror-parts.ts';
import { isRailId, RAIL_PREFIX, railRef } from './rails.ts';
import { mirroredHinge } from './door-types.ts';
import { cabinetSlide, isSlideWing, wingIndex, wingTrack } from './sliding.ts';
import { rebuildCabinet, spacesOf } from './spaces.ts';
import type { FrontNode } from './front-grid.ts';
import type { Board, Cabinet, CorpusParams, SlopeLow, SpaceNode } from './types.ts';
import { isKitGen, mirrorKitGen } from './kit.ts';
import { mirrorFittingSide, mirrorFittingX } from './mirror-fitting.ts';

/** Strom přihrádek v zrcadle (levá ↔ pravá). */
export function mirrorSpaces<N extends SpaceNode | FrontNode>(n: N): N {
  if (n.kind !== 'split') {
    // Čelo spotřebiče bez strany závěsu je sklopné (myčka), se stranou se otvírá jako dvířka (lednice, RD-114).
    if (n.front !== 'door' && !(n.front === 'integrated' && n.hinge)) return n;
    return { ...n, hinge: mirroredHinge(n.hinge ?? 'left') };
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

const SIDE_GEN: Readonly<Record<string, string>> = {
  ...{ 'side-l': 'side-r', 'side-r': 'side-l' },
  ...{ 'filler-l': 'filler-r', 'filler-r': 'filler-l' },
};
const SIDE_WORD: Readonly<Record<string, string>> = {
  ...{ levý: 'pravý', pravý: 'levý', levá: 'pravá', pravá: 'levá', vlevo: 'vpravo', vpravo: 'vlevo' },
  ...{ '1/2': '2/2', '2/2': '1/2' },
};
const swapWord = (s: string) => s.replace(/(levý|pravý|levá|pravá|vlevo|vpravo)$/, (w) => SIDE_WORD[w] ?? w);

/** Výchozí název dílce podle strany („bok levý“) v zrcadle; vlastní název zůstane. */
function mirrorName(name: string): string {
  if (/^příčka zdvojená [12]\/2$/.test(name)) return name.replace(/[12]\/2$/, (w) => SIDE_WORD[w] ?? w);
  return /^(bok|dvířka|dolištování|zásuvka \d+ – bočnice) \S+$/.test(name) ? swapWord(name) : name;
}

/** Klíč dílce `<druh>:<přihrádka>:<pořadí>…` po zrcadlení (pár dvířek a příčky sloupců v opačném pořadí). */
export function mirrorGen(spaces: SpaceNode, gen: string, faces?: FrontNode): string {
  const m = /^([a-z]+):([^:]+):(\d+)(.*)$/i.exec(gen);
  if (!m) return SIDE_GEN[gen] ?? mirrorPartGen(gen);
  const [, kind, k, idx, tail] = m as unknown as [string, string, string, string, string];
  // Korpus zásuvky z pole nezávislých čel: `drawer:f<pole>:…` (open.ts).
  const face = !!faces && (kind === 'face' || (kind === 'drawer' && k.startsWith('f')));
  const root = face && faces ? faces : spaces;
  const key = kind === 'drawer' && face ? k.slice(1) : k;
  const path = key === 'r' ? [] : key.split('.').map(Number);
  const node = nodeOf(root, path);
  let i = Number(idx);
  let end = swapWord(tail);
  if ((kind === 'front' || kind === 'face') && node?.kind !== 'split' && node?.front === 'doors') i = 1 - i;
  if (kind === 'bar' && node?.kind === 'split' && node.dir === 'cols') {
    i = node.children.length - 2 - i;
    // Zdvojená příčka: první deska je vlevo, druhá (`:2`) vpravo.
    if (node.double !== undefined) end = tail ? '' : ':2';
  }
  const mk = (key === k ? '' : 'f') + (mirrorPath(root, path).join('.') || 'r');
  return `${kind}:${mk}:${i}${end}`;
}

/** Součet krajů v ose x, kolem jejichž středu se skříň zrcadlí: korpus nebo deska stolu, jinak obal dílců. */
export function mirrorSpan(c: Cabinet): number {
  const width = c.corpus?.width ?? (c.kind === 'table' ? c.table?.width : undefined);
  if (width !== undefined) return width;
  const box = cabinetBox(c);
  return 2 * box.x + box.dx;
}

/** Korpus v zrcadle: dolištování na druhou stranu. */
function mirrorCorpus(p: CorpusParams): CorpusParams {
  if (!p.fillers) return p;
  const { left, right, ...rest } = p.fillers;
  return {
    ...p,
    fillers: {
      ...rest,
      ...(right !== undefined && { left: right }),
      ...(left !== undefined && { right: left }),
    },
  };
}

const LOW: Readonly<Record<SlopeLow, SlopeLow>> = {
  left: 'right',
  right: 'left',
  front: 'front',
  back: 'back',
};

/** Směr řezu editoru v zrcadle (jen u posunutého řezu; výchozí zůstává doleva). */
const mirrorLook = (c: Cabinet): Partial<Cabinet> =>
  c.editorCut === undefined && !c.editorLook
    ? {}
    : { editorLook: editorCutLook(c) === 'right' ? 'left' : 'right' };

/** Ruční šikmina a řez editoru (od levého konce) v zrcadle. */
function mirrorSettings(c: Cabinet): Partial<Cabinet> {
  const m = c.slope?.manual;
  const { dx } = cabinetBox(c);
  return {
    ...(m && c.slope && { slope: { ...c.slope, manual: { ...m, low: LOW[m.low] } } }),
    ...(c.editorCut !== undefined && { editorCut: dx - c.editorCut }),
    ...mirrorLook(c),
  };
}

/** Dílce po dráze a kování v zrcadle (`c` = původní skříň, `boards` = už překlopené dílce). */
function mirrorPieces(c: Cabinet, boards: readonly Board[], flip: FlipX): Partial<Cabinet> {
  const after = { ...c, boards };
  const fit = (x: CabinetFitting) => {
    const { x: at } = mirrorFittingX(c, x, flip);
    return { ...mirrorFittingSide(x, c, after), ...(at !== undefined && { x: at }) };
  };
  return {
    ...(c.fittings && { fittings: c.fittings.map(fit) }),
    ...(c.profileParts && { profileParts: c.profileParts.map((p) => mirrorProfilePart(p, flip)) }),
    ...(c.bentBoards && { bentBoards: c.bentBoards.map((b) => mirrorBentBoard(c, b, flip)) }),
    ...(c.slatClads && { slatClads: c.slatClads.map((s) => mirrorSlats(c, s, flip)) }),
  };
}

/** Klíč posuvného křídla v zrcadle: křídla se číslují zleva, první je potom poslední (RD-110). */
const mirrorWing = (c: Cabinet, gen: string): string | null =>
  c.sliding && isSlideWing({ gen }) ? `slide:${c.sliding.leaves - 1 - wingIndex({ gen })}` : null;

/** Křídlo s novým číslem patří na jinou kolej – posune se i to ručně upravené, které se už nepřepočítá. */
function onTrack(c: Cabinet, b: Board, gen: string): Board {
  if (!c.sliding || !isSlideWing(b)) return b;
  const tracks = wingTrack(c.sliding, wingIndex(b)) - wingTrack(c.sliding, wingIndex({ gen }));
  return tracks ? { ...b, y: b.y + tracks * (cabinetSlide(c)?.pitch ?? 0) } : b;
}

/** Výchozí název křídla podle jeho klíče; vlastní název zůstane. */
const wingName = (name: string, gen: string) =>
  name.replace(/^křídlo posuvné \d+/, `křídlo posuvné ${wingIndex({ gen }) + 1}`);

/**
 * Skříň zrcadlená v lokální ose x kolem středu mirrorSpan: dílce i s výřezy, díly po dráze, kování, přihrádky,
 * klíče dílců, dolištování, ruční šikmina a vlastní kóty; skříň s korpusem se nakonec přestaví.
 */
export function mirroredCabinet(c: Cabinet): Cabinet {
  const span = mirrorSpan(c);
  const flip = (x: number) => span - x;
  const root = spacesOf(c);
  const gen = (g: string) =>
    isKitGen(g) ? mirrorKitGen(c.boards, g) : (mirrorWing(c, g) ?? mirrorGen(root, g, c.fronts));
  const rail = (id: string) => {
    const { path, railId } = railRef(id);
    return `${RAIL_PREFIX}${mirrorPath(root, path).join('.') || 'r'}:${railId}`;
  };
  const dims = c.dims?.map((d) => mirrorDim(d, flip, (id) => (isRailId(id) ? rail(id) : id)));
  const boards = c.boards.map((b) => {
    const x = mirrorBoard(b, flip);
    if (!b.gen) return x;
    const g = gen(b.gen);
    const name = isSlideWing(b) ? wingName(b.name, g) : isKitGen(g) ? swapWord(b.name) : mirrorName(b.name);
    return { ...onTrack(c, x, g), name, gen: g };
  });
  const out: Cabinet = {
    ...c,
    boards,
    ...mirrorSettings(c),
    ...mirrorPieces(c, boards, flip),
    ...(dims && { dims }),
    ...(c.fronts && { fronts: mirrorSpaces(c.fronts) }),
    ...(c.removed && { removed: c.removed.map(gen) }),
    ...(c.table && { table: mirrorTable(c.table) }),
  };
  if (!c.corpus) return out;
  const corpus = mirrorCorpus(c.corpus);
  return rebuildCabinet({ ...out, corpus }, corpus, mirrorSpaces(root));
}
