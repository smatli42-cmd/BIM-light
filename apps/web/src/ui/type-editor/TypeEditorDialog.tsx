// Okno Editor typů (rozhodnutí uživatele 2026-11-26, krok 1): jedno okno pro typy všech prvků –
// vlevo seznam, uprostřed náhled skladby, vpravo vrstvy a vlastnosti. Stěny, desky, střechy, trámy, okna
// a dveře, vikýře, schodiště, základy. Druh se pozná z vybraného typu (s.typeEditor). Mění model jen přes
// příkazy jádra (základ 6).
import type { Session } from '../../session/session.ts';
import { IconButton } from '../icons/Icon.tsx';
import { Button } from '../kit/Button.tsx';
import { useSession } from '../use-session.ts';
import { DORMER_KIND } from './dormer-types/dormer-kind.tsx';
import { FOOTING_KIND } from './footing-types/footing-kind.tsx';
import { STAIR_KIND } from './stair-types/stair-kind.tsx';
import { firstOf, kindOf, type Kind } from './type-kinds.ts';
import { KindTabs } from './KindTabs.tsx';
import { StrayKeys } from './shell/stray-keys.ts';
import { goBack, returnOf } from './shell/type-return.ts';
import { undoKey } from './shell/undo-key.ts';
import { keepWindowType } from './window-types/type-actions.ts';
import { WindowShell } from './window-types/WindowShell.tsx';
import { keepLayerType, LayerShell } from './layer-types/LayerShell.tsx';
import type { LayerKind } from './layer-types/ctx.ts';
import { BEAM_KIND } from './member-types/beam-kind.tsx';
import { RAILING_KIND } from './member-types/railing-kind.tsx';
import { keepMemberType, MemberShell, type MemberEditor } from './member-types/MemberShell.tsx';
import { surfaceShell } from './surface-types/SurfaceShell.tsx';
import { cancelMaterialPick, dropMaterialPick, materialPickOf } from '../../session/material-pick.ts';
import { recallTypeEditor, useTypeEditorMemory } from './type-editor-memory.ts';

/** Bez určeného typu se okno otevře tam, kde se naposledy zavřelo (type-editor-memory.ts). */
export function openTypeEditor(s: Session, typeId?: string) {
  dropMaterialPick(s);
  s.typeEditor = typeId ?? recallTypeEditor(s) ?? s.wallTypeId;
  s.changed();
}

function close(s: Session) {
  dropMaterialPick(s);
  s.typeEditor = null;
  s.changed();
}

/** Esc: při výběru materiálu přes „…“ návrat zpět bez změny, jinak zavřít okno. */
function onKey(s: Session, e: KeyboardEvent, keep: (s: Session) => void) {
  e.stopPropagation();
  if (e.ctrlKey && !e.altKey) return undoKey(s, e, keep);
  if (e.key !== 'Escape') return;
  if (materialPickOf(s)) cancelMaterialPick(s);
  else close(s);
}

const LAYERED: Partial<Record<Kind, LayerKind>> = {
  walls: 'wallType',
  slabs: 'slabType',
  roofs: 'roofType',
};

const MEMBERS: Partial<Record<Kind, MemberEditor>> = {
  footings: FOOTING_KIND,
  beams: BEAM_KIND,
  railings: RAILING_KIND,
  stairs: STAIR_KIND,
  dormers: DORMER_KIND,
};

/** Tělo druhu s velkým náhledem (kostra shell/) a co udělat po Zpět. */
function shellOf(s: Session, kind: Kind) {
  const layered = LAYERED[kind];
  if (kind === 'openings') return { keep: keepWindowType, body: <WindowShell s={s} /> };
  if (layered)
    return { keep: keepLayerType(layered), body: <LayerShell key={layered} s={s} kind={layered} /> };
  const member = MEMBERS[kind];
  if (member) return { keep: keepMemberType(member), body: <MemberShell key={kind} s={s} kind={member} /> };
  return surfaceShell(s, kind);
}

/** „‹ Zpět na VK1“: typ stěny nebo střechy otevřený z karty vikýře. */
function BackLink({ s }: { s: Session }) {
  const from = s.model.dormerTypes[returnOf(s) ?? ''];
  if (!from) return null;
  return (
    <Button small testid="type-back" onClick={() => goBack(s)}>
      ‹ Zpět na {from.mark || from.name}
    </Button>
  );
}

function Head({ s, kind }: { s: Session; kind: Kind }) {
  const open = (id: Kind) => {
    dropMaterialPick(s);
    s.typeEditor = firstOf(s, id) ?? '';
    s.changed();
  };
  return (
    <header class="dlg-head">
      <strong class="dlg-title">Editor typů</strong>
      <KindTabs kind={kind} onPick={open} />
      <BackLink s={s} />
      <span class="dlg-close">
        <IconButton icon="close" label="Zavřít" testid="type-editor-close" onClick={() => close(s)} />
      </span>
    </header>
  );
}

/* Kostra s velkým náhledem zapisuje změny hned, patička s Hotovo tam není. */
export function TypeEditorDialog({ s }: { s: Session }) {
  useSession(s);
  const memory = useTypeEditorMemory(s);
  if (s.typeEditor === null) return null;
  const kind = kindOf(s, s.typeEditor);
  const shell = shellOf(s, kind);
  return (
    <div class="dialog-back" onMouseDown={(e) => e.target === e.currentTarget && close(s)}>
      <div
        class="dialog dlg type-editor-dialog panel te-shelled"
        role="dialog"
        aria-label="Editor typů"
        data-testid="type-editor-dialog"
        {...memory}
        onKeyDown={(e) => onKey(s, e, shell.keep)}
      >
        <StrayKeys />
        <Head s={s} kind={kind} />
        <div class="dlg-body te-wrap">{shell.body}</div>
      </div>
    </div>
  );
}
