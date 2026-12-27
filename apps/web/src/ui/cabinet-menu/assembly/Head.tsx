// Hlava panelu sestavy (maketa 1.1–1.3): název a obrázek sestavy nebo vybrané věci, drobeček zpět na celou sestavu, koš
// a zrušení výběru, záložky, hledání a karta zapnutého nástroje.
import { assemblyPick, assemblyPicks, setAssemblyPick } from '../../../session/assembly-editor.ts';
import { addingTo, stopAdding } from '../../../session/assembly-add.ts';
import { asmDimToolOn, toggleAsmDimTool } from '../../../session/assembly-dim-tool.ts';
import { asmKind, asmMenuOf, setAsmQuery, setAsmTab } from '../../../session/assembly-menu.ts';
import { softItem, softPiece } from '../../../session/assembly-soft.ts';
import { dropSoft } from '../../../session/assembly-soft-ref.ts';
import {
  addShared,
  asmToolHint,
  asmToolOf,
  setSpanByPieces,
  stopAsmTool,
} from '../../../session/assembly-tool.ts';
import { placeToolOf } from '../../../session/item-place-tool.ts';
import { menuCtx } from '../ctx.ts';
import { IconAct, ToolStrip } from '../MenuHead.tsx';
import { Act, Glyph, Tabs } from '../parts.tsx';
import { Pic } from '../Pic.tsx';
import { ASM_FN, type AsmFn } from './catalog.ts';
import { pickedTitle, wholeNote } from './names.ts';
import type { AsmCtx } from './parts.tsx';

export function dropAsmPick({ s, a }: Pick<AsmCtx, 's' | 'a'>) {
  if (assemblyPick(a.id)) setAssemblyPick(s, a.id, null);
  else dropSoft(s, a.id);
}

/** Koš a klávesa Delete: společný díl, deska a věc zmizí; vybrané kusy smaže jen Delete (Vyjmout je nechá stát). */
export function dropPicked({ s, a }: Pick<AsmCtx, 's' | 'a'>) {
  const id = assemblyPick(a.id) ?? '';
  const it = softItem(s, a);
  const kind = asmKind(s, a);
  if (it) s.run('item.delete', { itemIds: [it.id] });
  else if (kind === 'deska' && s.run('worktop.delete', { worktopIds: [id] }).ok)
    setAssemblyPick(s, a.id, null);
  else if (kind === 'spolecny' && s.run('assembly.removeSharedPart', { ids: [id] }).ok)
    setAssemblyPick(s, a.id, null);
  else if (kind === 'kus' || kind === 'vice') {
    const ids = assemblyPicks(a.id);
    const worktopIds = ids.filter((x) => s.model.worktops[x]);
    s.run('selection.delete', { cabinetIds: ids.filter((x) => s.model.cabinets[x]), worktopIds });
  }
}

export function AsmTitle({ x }: { x: AsmCtx }) {
  const { s, a } = x;
  const p = pickedTitle(x);
  const kind = asmKind(s, a);
  return (
    <header class="cm-hd">
      <Pic name={p?.pic ?? 'd_sestava'} plain={!p} />
      <div>
        {p && (
          <button type="button" class="cp-b cm-drob" data-testid="cm-crumb" onClick={() => dropAsmPick(x)}>
            <Glyph d="back" />
            {a.name || a.mark}
          </button>
        )}
        <h2 data-testid="cm-title">{p?.name ?? (a.name || a.mark)}</h2>
        {!p && <p data-testid="cm-mark">{wholeNote(s.model, a)}</p>}
      </div>
      {p && (
        <div class="cm-ak">
          {kind !== 'kus' && kind !== 'vice' && (
            <IconAct testid="cm-delete" icon="trash" label="Smazat" run={() => dropPicked(x)} />
          )}
          <IconAct testid="cm-unpick" icon="close" label="Zrušit výběr" run={() => dropAsmPick(x)} />
        </div>
      )}
    </header>
  );
}

const TABS = [
  ['pridat', 'Přidat'],
  ['nastavit', 'Nastavit'],
] as const;

export const AsmTabs = ({ x: { s, a } }: { x: AsmCtx }) => (
  <Tabs
    testid="cm-tab"
    label="Co panel ukazuje"
    value={asmMenuOf(s, a).tab}
    items={TABS}
    on={(t) => setAsmTab(s, a, t)}
  />
);

export function AsmSearch({ x: { s, a } }: { x: AsmCtx }) {
  const m = asmMenuOf(s, a);
  if (m.tab !== 'pridat' || m.page || asmKind(s, a)) return null;
  return (
    <div class="cm-najdi">
      <Glyph d="find" />
      <input
        data-testid="cm-search"
        placeholder="Najít funkci"
        aria-label="Najít funkci"
        autocomplete="off"
        value={m.query}
        onInput={(e) => setAsmQuery(s, a, e.currentTarget.value)}
      />
    </div>
  );
}

interface Card {
  readonly name: string;
  readonly hint: string;
  readonly stop: () => void;
}

function cardOf({ s, a }: AsmCtx): Card | null {
  const t = asmToolOf(a.id);
  if (t)
    return {
      name: ASM_FN[t.tile as AsmFn].name.replace(/\u00ad/g, ''),
      hint: asmToolHint(a.id) ?? '',
      stop: () => void stopAsmTool(s, a.id),
    };
  if (asmDimToolOn(a.id))
    return {
      name: 'Kóta',
      hint: 'Klikněte na dvě hrany v půdorysu nebo v čele, třetí klik kótu usadí.',
      stop: () => toggleAsmDimTool(s, a.id),
    };
  if (addingTo(s) === a.id)
    return {
      name: 'Skříň z půdorysu',
      hint: 'V půdorysu nebo ve 3D klikejte na skříně, které k sestavě patří.',
      stop: () => void stopAdding(s),
    };
  return null;
}

/** Karta nástroje: co dělá klik; u společného dílu i „Přes celou řadu“. */
export function AsmToolStrip({ x }: { x: AsmCtx }) {
  const { s, a } = x;
  const c = softPiece(s, a);
  if (c && placeToolOf(c.id)) return <ToolStrip x={menuCtx(s, c, x.wide, () => {})} />;
  const card = cardOf(x);
  if (!card) return null;
  const t = asmToolOf(a.id);
  const all = () => {
    if (t?.kind !== 'range') return;
    setSpanByPieces(s, a.id, false);
    const made = addShared(s, a, t.part);
    if (made) setAssemblyPick(s, a.id, made);
  };
  return (
    <div class="cm-ukaz" role="status" data-testid="cm-tool">
      <span>
        <b>{card.name}</b>
        <br />
        {card.hint}
      </span>
      <IconAct testid="cm-tool-stop" icon="close" label="Ukončit nástroj" run={card.stop} />
      {t?.kind === 'range' && t.part !== 'sideCover' && (
        <div class="cm-tlac">
          <Act testid="cm-range-all" run={all}>
            Přes celou sestavu
          </Act>
        </div>
      )}
    </div>
  );
}

/** Kolik je vybráno, ať klíč stránky pozná změnu výběru. */
export const pickKey = ({ s, a }: AsmCtx) => [...assemblyPicks(a.id), softItem(s, a)?.id ?? ''].join();
