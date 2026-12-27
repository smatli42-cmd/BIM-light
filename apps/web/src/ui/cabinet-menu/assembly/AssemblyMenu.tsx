// Levý panel editoru sestavy podle schválené makety (docs/maketa-menu-nabytku.md): stejná kostra
// jako panel skříně – hlava, záložky Přidat a Nastavit, stránka; v široké podobě seznam vlevo.
import type { FurnitureAssembly, Id } from '@bim-light/core';
import { useRef } from 'preact/hooks';
import { assemblyPick, assemblyPicks, openAssemblyPiece } from '../../../session/assembly-editor.ts';
import { asmKind, asmMenuOf, isAsmList, openAsmPage } from '../../../session/assembly-menu.ts';
import { editFurniturePart, softItem, softPiece } from '../../../session/assembly-soft.ts';
import type { Session } from '../../../session/session.ts';
import { useKeepTile } from '../keep-tile.ts';
import { useWide } from '../../cabinet-panel/use-wide.ts';
import { menuCtx } from '../ctx.ts';
import { Act, Note, Row } from '../parts.tsx';
import { SetItem } from '../set-item.tsx';
import { AssemblyFixes } from '../appliance-fix.tsx';
import { AsmAddTab } from './AddTab.tsx';
import {
  ASM_CATALOG,
  ASM_GROUPS,
  ASM_OFFERS,
  ASM_SETTINGS,
  ASM_SET_IDS,
  isAsmSetting,
  isTopSetting,
  TOP_SETTINGS,
} from './catalog.ts';
import { AsmSearch, AsmTabs, AsmTitle, AsmToolStrip, pickKey } from './Head.tsx';
import { pickedTitle } from './names.ts';
import { AsmBack, type AsmCtx } from './parts.tsx';
import { SetDeck } from './set-deck.tsx';
import { SetPiece } from './set-piece.tsx';
import { SetShared } from './set-shared.tsx';
import { SetTop, TOP_PAGES } from './set-top.tsx';
import { SetWhole } from './set-whole.tsx';
import { ASM_SET_PAGES } from './whole-pages.tsx';
import '../../../styles/cabinet-panel.css';
import '../../../styles/cabinet-fields.css';
import '../../../styles/cabinet-pics.css';
import '../../../styles/cabinet-menu.css';
import '../../../styles/cabinet-menu-parts.css';
import '../../../styles/cabinet-menu-top.css';

/** Panel, sedák, opěrák nebo díl z AI; díl na desce kusu má i cestu do jeho editoru. */
function SetSoft({ x }: { x: AsmCtx }) {
  const { s, a, wide } = x;
  const [c, it] = [softPiece(s, a), softItem(s, a)];
  if (!c || !it) return null;
  const own = <SetItem x={menuCtx(s, c, wide, () => {})} />;
  if (asmKind(s, a) === 'calouneni') return own;
  return (
    <>
      {own}
      <Act testid="asm-soft-open" run={() => editFurniturePart(s, it)}>
        Upravit v editoru kusu
      </Act>
    </>
  );
}

function SetPicked({ x }: { x: AsmCtx }) {
  const { s, a } = x;
  const id = assemblyPick(a.id) ?? '';
  const [c, w, it] = [s.model.cabinets[id], s.model.worktops[id], softItem(s, a)];
  switch (asmKind(s, a)) {
    case 'vice':
      return (
        <Note>
          Vybráno {assemblyPicks(a.id).length}. Co se má přes ně natáhnout, je v záložce Přidat; míry má každý
          kus své.
        </Note>
      );
    case 'deska':
      return w ? <SetTop x={x} w={w} /> : null;
    case 'spolecny':
      return c?.shared ? <SetShared x={x} c={c} b={c.shared} /> : null;
    case 'kus':
      return c ? <SetPiece x={x} c={c} /> : null;
    case 'naDesce':
      return it && <SetDeck x={x} it={it} />;
    default:
      return <SetSoft x={x} />;
  }
}

function SetTab({ x }: { x: AsmCtx }) {
  const { s, a } = x;
  const { page } = asmMenuOf(s, a);
  const w = s.model.worktops[assemblyPick(a.id) ?? ''];
  if (w && isTopSetting(page)) {
    const Body = TOP_PAGES[page];
    return (
      <>
        <AsmBack x={x} name={TOP_SETTINGS[page][0]} />
        <Body x={x} w={w} />
      </>
    );
  }
  if (asmKind(s, a)) return <SetPicked x={x} />;
  if (!isAsmSetting(page)) return <SetWhole x={x} />;
  const Body = ASM_SET_PAGES[page];
  return (
    <>
      <AsmBack x={x} name={ASM_SETTINGS[page][0]} />
      <Body x={x} />
    </>
  );
}

/** Seznam vlevo v široké podobě: skupiny, nebo řádky Nastavit; nahoře vybraná věc nebo Rozměry. */
function Nav({ x }: { x: AsmCtx }) {
  const { s, a } = x;
  const { tab, page } = asmMenuOf(s, a);
  const kind = asmKind(s, a);
  const add = tab === 'pridat';
  const title = pickedTitle(x);
  const first = kind ? (add ? ASM_OFFERS[kind].title : (title?.name ?? '')) : 'Rozměry';
  const rows = add
    ? ASM_CATALOG.map((g) => [g, ASM_GROUPS[g].name, ASM_GROUPS[g].pic] as const)
    : s.model.worktops[assemblyPick(a.id) ?? '']
      ? (Object.entries(TOP_SETTINGS).map(([id, [n, p]]) => [id, n, p] as const) as readonly (readonly [
          string,
          string,
          string,
        ])[])
      : kind
        ? []
        : ASM_SET_IDS.map((id) => [id, ...ASM_SETTINGS[id]] as const);
  const open = page ?? (kind || !add ? null : 'kusy');
  return (
    <nav class="cm-nav" aria-label="Skupiny" data-testid="cm-nav">
      {(kind || !add) && (
        <Row
          testid="cm-nav-first"
          name={first}
          pic={title?.pic ?? 'rozmery'}
          current={!page}
          run={() => openAsmPage(s, a, null)}
        />
      )}
      {rows.map(([id, name, pic]) => (
        <Row
          key={id}
          testid={`cm-nav-${id}`}
          name={name}
          pic={pic}
          current={open === id}
          run={() => openAsmPage(s, a, id)}
        />
      ))}
    </nav>
  );
}

/** Dvojklik na kus v seznamu ho otevře. První klik kus vybere a panel se překreslí, druhý proto chytí celý panel. */
function usePieceOpen(s: Session) {
  const last = useRef<Id | null>(null);
  return (e: MouseEvent) => {
    const id = last.current;
    last.current = (e.target as Element).closest?.<HTMLElement>('[data-piece]')?.dataset['piece'] ?? null;
    if (e.detail !== 2 || !id || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    e.stopPropagation();
    openAssemblyPiece(s, id);
  };
}

export function AssemblyMenu({ s, a }: { s: Session; a: FurnitureAssembly }) {
  const { ref, wide } = useWide();
  useKeepTile(ref);
  const x: AsmCtx = { s, a, wide };
  const m = asmMenuOf(s, a);
  const openPiece = usePieceOpen(s);
  return (
    <div
      class={`cm cp${wide ? ' wide' : ''}`}
      data-testid="assembly-menu"
      ref={ref}
      onClickCapture={openPiece}
    >
      <AsmTitle x={x} />
      <AsmTabs x={x} />
      <AsmSearch x={x} />
      <div class="cm-cols">
        {wide && <Nav x={x} />}
        {/* Nová stránka začíná nahoře, překreslení téže stránky a výběr v seznamu posun nechá. */}
        <div
          class="cm-in"
          key={`${m.tab}/${m.page}/${isAsmList(m.page) ? '' : pickKey(x)}`}
          data-testid="cm-page"
        >
          {m.tab === 'pridat' ? <AsmAddTab x={x} /> : <SetTab x={x} />}
        </div>
      </div>
      {/* Karta nástroje pod stránkou, ať dlaždice zůstane pod myší. */}
      <div class="cm-hlasky">
        <AsmToolStrip x={x} />
        <AssemblyFixes x={x} />
      </div>
    </div>
  );
}
