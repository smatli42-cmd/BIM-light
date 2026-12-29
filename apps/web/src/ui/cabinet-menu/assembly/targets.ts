// Co udělá klik na funkci v panelu sestavy a v její paletě zkratek: jeden příkaz nad výběrem, nástroj do kresby, nebo
// stránka s poli. Každá změna je tentýž příkaz, jaký pošle AI.
import {
  plinthMembers,
  slotOf,
  standingMembers,
  undersideOf,
  worktopJointSpan,
  worktopJunctionMarks,
  worktopsOfAssembly,
  type Id,
  type ItemTemplateId,
  type PlinthStyle,
  type SharedPartKind,
  type Worktop,
} from '@bim-light/core';
import { asmDimToolOn, toggleAsmDimTool } from '../../../session/assembly-dim-tool.ts';
import { assemblyPicks, setAssemblyPick } from '../../../session/assembly-editor.ts';
import { openAsmPage } from '../../../session/assembly-menu.ts';
import { holdSoft, softItem, softPiece } from '../../../session/assembly-soft.ts';
import {
  addShared,
  asmToolOf,
  placeInSlot,
  setAsmTool,
  spanByPieces,
  stopAsmTool,
} from '../../../session/assembly-tool.ts';
import { addingTo, startAdding, stopAdding } from '../../../session/assembly-add.ts';
import { pickedSpacesOf } from '../../../session/cabinet-board.ts';
import { selectEditorTool } from '../../../session/cabinet-tools.ts';
import { placeToolOf } from '../../../session/item-place-tool.ts';
import { createAssemblyWorktop } from '../../assembly-editor/AssemblyWorktops.tsx';
import { faceBehind } from '../../item-place/face-names.ts';
import { takePanel, takeSeat } from '../../item-place/take.ts';
import { choicesFor, setChoice } from '../../worktop/JunctionMarks.tsx';
import {
  assemblyFeet,
  onPlain,
  onShape,
  SLED,
  togglePlain,
  toggleShape,
  TURNED,
  type Feet,
} from '../feet.ts';
import type { AsmFn } from './catalog.ts';
import { appliancesIn, hoodsOver, isBuiltin, itemsOnTop, onTop, takeOnTop, topOf, type Asm } from './deck.ts';

export interface AsmTarget {
  readonly run: (x: Asm) => void;
  readonly on?: (x: Asm) => boolean;
  /** Nástroj do kresby: druhý klik na dlaždici ho odloží. */
  readonly tool?: true;
}

/** Odloží, co je v ruce: rozdělaný díl, výřez, kótu, čalounění i přidávání kusů. */
export function dropTools({ s, a }: Asm) {
  stopAsmTool(s, a.id);
  stopAdding(s);
  if (asmDimToolOn(a.id)) toggleAsmDimTool(s, a.id);
  const c = softPiece(s, a);
  if (c && placeToolOf(c.id)) selectEditorTool(s, c.id);
}

/** Klik na dlaždici funkce v panelu nebo v paletě. */
export function runFn(x: Asm, id: AsmFn) {
  const t = ASM_TARGETS[id];
  const was = t.tool && t.on?.(x);
  dropTools(x);
  if (!was) t.run(x);
}

/** Vybrané kusy sestavy (bez společných dílů a desek). */
export const pickedPieces = ({ a }: Asm): Id[] =>
  assemblyPicks(a.id).filter((id) => a.memberIds.includes(id));

/** Společný díl hned přes vybrané kusy, bez výběru přes celou sestavu; s volbou Od kusu do kusu nástroj „první a poslední
 *  kus“, druhý klik na dlaždici ho odloží. */
const shared = (tile: AsmFn, part: SharedPartKind): AsmTarget => ({
  tool: true,
  on: ({ a }) => asmToolOf(a.id)?.tile === tile,
  run: (x) => {
    const { s, a } = x;
    if (spanByPieces(a.id)) {
      setAssemblyPick(s, a.id, null);
      return setAsmTool(s, { kind: 'range', aId: a.id, tile, part, first: null });
    }
    const made = addShared(s, a, part, pickedPieces(x));
    if (made) setAssemblyPick(s, a.id, made);
  },
});

const soft = (tile: 'calPanel' | 'panelZed' | 'sedakMezi' | 'operakMezi'): AsmTarget => ({
  tool: true,
  on: ({ s, a }) => {
    const c = softPiece(s, a);
    return !!c && placeToolOf(c.id)?.tile === tile;
  },
  run: ({ s, a }) => {
    const c = softPiece(s, a);
    if (!c) return;
    holdSoft(a, c.id);
    if (tile === 'sedakMezi') takeSeat(s, c, tile, 'seat');
    else if (tile === 'operakMezi') takeSeat(s, c, tile, 'back');
    else takePanel(s, c, tile === 'panelZed' ? faceBehind(c.id) : null, tile);
  },
});

const page = (id: string, tab: 'pridat' | 'nastavit' = 'pridat'): AsmTarget => ({
  run: ({ s, a }) => openAsmPage(s, a, id, tab),
});
const topPage = (id: string | null): AsmTarget => ({ run: (x) => void onTop(x, id) });

/** Pracovní deska nad vybranými kusy (bez výběru nad spodní řadou); kde už leží, tu vybere. */
function layTop(x: Asm) {
  const { s, a } = x;
  const ids = pickedPieces(x);
  const all = worktopsOfAssembly(s.model, a);
  const own = all.find((w) => (ids.length ? ids.every((id) => w.cabinetIds.includes(id)) : true));
  if (own) setAssemblyPick(s, a.id, own.id);
  else createAssemblyWorktop(s, a);
}

/** Proč roh nejde spojit: dvě desky připojených linek se nejdřív musí stát jednou (zkušební stavby 5-1). */
const noCorner = ({ s, a }: Asm) =>
  worktopsOfAssembly(s.model, a).length > 1
    ? 'Sestava má víc desek. Smažte je a klikněte na Pracovní deska – vznikne jedna přes roh, tu pak spojíte.'
    : 'Deska nemá roh. V rovné desce použijte Spoj v řadě.';

/** Druh spoje jediného rohu hned, víc rohů nebo žádný řeší stránka Spoje. */
const corner = (kind: 'miter' | 'butt'): AsmTarget => ({
  run: (x) => {
    const w = onTop(x, 'spoje');
    if (!w) return;
    const marks = worktopJunctionMarks(x.s.model, w);
    const [m] = marks;
    if (!m) return x.s.toast(noCorner(x), 'bad');
    const c = choicesFor(m).find((q) => q.kind === kind && !q.other);
    if (!c) return x.s.toast('Na pokos jde jen roh do L, tady deska končí uprostřed druhé řady.', 'bad');
    if (marks.length === 1) setChoice(x.s, w, m, c);
  },
});

/** Nejdelší kus desky mezi rovnými spoji rozdělí v půlce. */
export function nextJoint(s: Asm['s'], w: Worktop): number {
  const ends = [0, ...[...w.joints].sort((p, q) => p - q), worktopJointSpan(s.model, w)];
  const gaps = ends.slice(1).map((to, i) => ({ from: ends[i] as number, to }));
  const long = gaps.sort((p, q) => q.to - q.from - (p.to - p.from))[0] ?? { from: 0, to: 0 };
  return Math.round((long.from + long.to) / 2);
}

export const addJoint = (s: Asm['s'], w: Worktop) =>
  s.run('worktop.update', { worktopId: w.id, joints: [...w.joints, nextJoint(s, w)].sort((p, q) => p - q) });

const deck = (tile: 'varna' | 'drez' | 'umyvadlo'): AsmTarget => ({
  tool: true,
  on: ({ s, a }) => {
    const c = softPiece(s, a);
    return !!c && placeToolOf(c.id)?.tile === tile;
  },
  run: (x) => takeOnTop(x, tile),
});

/** Digestoř nad vybranou varnou desku, jinak nad první bez digestoře. */
function placeHood(x: Asm) {
  const { s, a } = x;
  const w = topOf(x);
  if (!w) return void onTop(x, null);
  const m = s.model;
  const hobs = itemsOnTop(m, w).filter((it) => isBuiltin(m, it, 'hob'));
  const picked = softItem(s, a);
  const hoods = hoodsOver(m, w);
  const bare = hobs.find(
    (h) => !hoods.some((q) => Math.hypot(q.point.x - h.point.x, q.point.y - h.point.y) < 600),
  );
  const hob = hobs.find((h) => h.id === picked?.id) ?? bare ?? hobs[0];
  if (!hob) return s.toast('Digestoř přijde nad varnou desku – nejdřív dejte Varnou desku.', 'bad');
  if (s.run('appliance.placeHood', { hobId: hob.id }).ok) openAsmPage(s, a, 'vestavby', 'pridat');
}

/** Vybraná přihrádka skříňky už spotřebič má (po vložení zůstane vybraná): další patří do jiné skříňky. */
function slotTaken(s: Asm['s'], cabinetId: Id): boolean {
  const [path] = pickedSpacesOf(cabinetId);
  return appliancesIn(s.model, cabinetId).some((f) => {
    const at = slotOf(s.model.items[f.id] ?? {});
    return !!at && !!path && `${at.path}` === `${path}`;
  });
}

/** Spotřebič do vybrané skříňky hned, jinak nástroj „klik na skříňku“; nevejde-li se, panel řekne proč. */
const appliance = (tile: AsmFn, template: ItemTemplateId): AsmTarget => ({
  tool: true,
  on: ({ a }) => asmToolOf(a.id)?.tile === tile,
  run: (x) => {
    const { s, a } = x;
    const [cabinetId] = pickedPieces(x);
    openAsmPage(s, a, 'vestavby', 'pridat');
    if (cabinetId && !slotTaken(s, cabinetId)) placeInSlot(s, cabinetId, template);
    else setAsmTool(s, { kind: 'slot', aId: a.id, tile, template });
  },
});

/** Čelo na spotřebič ve vybrané přihrádce, jinak na první ve skříňce. */
function coverAppliance(x: Asm) {
  const { s } = x;
  const [id] = pickedPieces(x);
  const [picked] = id ? pickedSpacesOf(id) : [];
  const paths = (id ? appliancesIn(s.model, id) : []).flatMap((f) => {
    const at = slotOf(s.model.items[f.id] ?? {});
    return at ? [at.path] : [];
  });
  const path = paths.find((p) => `${p}` === `${picked}`) ?? paths[0];
  if (!id || !path) return s.toast('Vyberte skříňku, ve které spotřebič je.', 'bad');
  s.run('cabinet.setSpace', { cabinetId: id, path, front: 'integrated' });
}

const plinthOf = ({ s, a }: Asm) => plinthMembers(s.model, a)[0]?.corpus;
const plinth = (style: PlinthStyle): AsmTarget => ({
  on: (x) => {
    const k = plinthOf(x);
    return !!k?.plinth && (k.plinthStyle ?? 'recessed') === style;
  },
  run: ({ s, a }) => {
    // Nohy všech kusů ustoupí soklu, vše jeden krok Zpět.
    const mark = s.editor.mark();
    const feet = standingMembers(s.model, a).some((c) => undersideOf(c));
    if (feet && !assemblyFeet(s, a).set({ kind: 'none' })) return;
    if (!s.run('assembly.setPlinthStyle', { id: a.id, style }).ok) return s.editor.rollback(mark);
    if (feet) s.editor.squash(mark, 'Sokl sestavy');
    s.changed();
  },
});
/** Nohy, kolečka a podnož pod všemi kusy na podlaze; druhé kliknutí je odebere. */
const feet = (on: (f: Feet) => boolean, run: (f: Feet) => boolean): AsmTarget => ({
  on: ({ s, a }) => on(assemblyFeet(s, a)),
  run: ({ s, a }) => void run(assemblyFeet(s, a)),
});
const plain = (kind: 'caster' | 'foot') =>
  feet(
    (f) => onPlain(f, kind),
    (f) => togglePlain(f, kind),
  );
const shaped = (kind: 'foot' | 'base', template: string) =>
  feet(
    (f) => onShape(f, template),
    (f) => toggleShape(f, kind, template),
  );

export const ASM_TARGETS: Readonly<Record<AsmFn, AsmTarget>> = {
  pridatKus: page('novaSkrinka'),
  existS: {
    tool: true,
    on: ({ s, a }) => addingTo(s) === a.id,
    run: ({ s, a }) => {
      openAsmPage(s, a, 'zPudorysu', 'pridat');
      startAdding(s, a.id);
    },
  },
  sloucitS: page('sestavy'),
  sKryci: shared('sKryci', 'topCover'),
  sSokl: shared('sSokl', 'plinth'),
  sBok: shared('sBok', 'sideCover'),
  sZada: shared('sZada', 'backCover'),
  sLista: shared('sLista', 'strip'),
  sedak: shared('sedak', 'seat'),
  operak: shared('operak', 'backrest'),
  vlastniS: shared('vlastniS', 'custom'),
  sedakMezi: soft('sedakMezi'),
  operakMezi: soft('operakMezi'),
  calPanel: soft('calPanel'),
  panelZed: soft('panelZed'),
  pracDeska: { run: layTop },
  presah: topPage(null),
  deskaRoh: topPage('rohy'),
  vyrez: {
    tool: true,
    on: ({ a }) => asmToolOf(a.id)?.kind === 'cutout',
    run: (x) => {
      const w = onTop(x, 'vyrezy');
      if (w) setAsmTool(x.s, { kind: 'cutout', aId: x.a.id, tile: 'vyrez', worktopId: w.id });
    },
  },
  spojP: corner('miter'),
  spojT: corner('butt'),
  spojR: {
    run: (x) => {
      const w = onTop(x, 'spoje');
      if (w) addJoint(x.s, w);
    },
  },
  trouba: appliance('trouba', 'oven'),
  mikro: appliance('mikro', 'microwave'),
  kompakt: appliance('kompakt', 'compactOven'),
  ohrev: appliance('ohrev', 'warmingDrawer'),
  kavovar: appliance('kavovar', 'coffeeMachine'),
  lednice: appliance('lednice', 'fridge'),
  mycka: appliance('mycka', 'dishwasher'),
  integr: { run: coverAppliance },
  varna: deck('varna'),
  drez: deck('drez'),
  umyvadlo: deck('umyvadlo'),
  digestor: { run: placeHood },
  soklZ: plinth('recessed'),
  soklP: plinth('flush'),
  soklN: plinth('legs'),
  nozky: plain('foot'),
  kolecka: plain('caster'),
  nohySoustr: shaped('foot', TURNED),
  podAi: shaped('base', SLED),
  kota: { tool: true, on: ({ a }) => asmDimToolOn(a.id), run: ({ s, a }) => toggleAsmDimTool(s, a.id) },
};
