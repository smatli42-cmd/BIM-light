// Okno Editor typů (rozhodnutí uživatele 2026-11-26, krok 1): jedno okno pro typy všech prvků –
// vlevo seznam, uprostřed náhled skladby, vpravo vrstvy a vlastnosti. Stěny, desky, střechy, trámy, okna
// a dveře, vikýře. Druh se pozná z vybraného typu (s.typeEditor). Mění model jen přes
// příkazy jádra (základ 6).
import type { BeamType } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { IconButton } from '../icons/Icon.tsx';
import { Button } from '../kit/Button.tsx';
import { useSession } from '../use-session.ts';
import { BeamTypeEditor, BeamTypeList, BeamTypePreview } from './BeamTypes.tsx';
import { DormerTypesBody } from './DormerTypes.tsx';
import { StairTypesBody } from './StairTypes.tsx';
import { RailingTypesBody } from './RailingTypes.tsx';
import { CoveringTypesBody } from './CoveringTypes.tsx';
import { firstOf, kindOf, KINDS, OWN, type Kind, type OwnKind } from './type-kinds.ts';
import { KindTabs } from './KindTabs.tsx';
import { StrayKeys } from './shell/stray-keys.ts';
import { undoKey } from './shell/undo-key.ts';
import { keepWindowType } from './window-types/type-actions.ts';
import { WindowShell } from './window-types/WindowShell.tsx';
import { keepLayerType, LayerShell } from './layer-types/LayerShell.tsx';
import type { LayerKind } from './layer-types/ctx.ts';
import { BEAM_KIND } from './member-types/beam-kind.tsx';
import { RAILING_KIND } from './member-types/railing-kind.tsx';
import { keepMemberType, MemberShell, type MemberEditor } from './member-types/MemberShell.tsx';
import { flag } from '../../flags.ts';
import { AppearanceTypesBody } from './AppearanceTypes.tsx';
import { LabelTypesBody } from '../label-editor/LabelTypes.tsx';
import { MaterialsTabBody } from '../materials/MaterialsTab.tsx';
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
function onKey(s: Session, e: KeyboardEvent, keep: ((s: Session) => void) | null) {
  e.stopPropagation();
  if (keep && e.ctrlKey && !e.altKey) return undoKey(s, e, keep);
  if (e.key !== 'Escape') return;
  if (materialPickOf(s)) cancelMaterialPick(s);
  else close(s);
}

const LAYERED: Partial<Record<Kind, LayerKind>> = {
  walls: 'wallType',
  slabs: 'slabType',
  roofs: 'roofType',
};

const MEMBERS: Partial<Record<Kind, MemberEditor>> = { beams: BEAM_KIND, railings: RAILING_KIND };

/** Druhy s velkým náhledem (kostra shell/): okna a dveře; stěny, desky a střechy; trámy a zábradlí
 * zatím podle přepínače. */
function shellOf(s: Session, kind: Kind) {
  const layered = LAYERED[kind];
  if (kind === 'openings') return { keep: keepWindowType, body: <WindowShell s={s} /> };
  if (layered)
    return { keep: keepLayerType(layered), body: <LayerShell key={layered} s={s} kind={layered} /> };
  const member = MEMBERS[kind];
  if (member && flag('editor-typu-tramy'))
    return { keep: keepMemberType(member), body: <MemberShell key={kind} s={s} kind={member} /> };
  return null;
}

function Head({ s, kind, shell }: { s: Session; kind: Kind; shell: boolean }) {
  const open = (id: Kind) => {
    dropMaterialPick(s);
    s.typeEditor = firstOf(s, id) ?? '';
    s.changed();
  };
  return (
    <header class="dlg-head">
      <strong class="dlg-title">Editor typů</strong>
      {shell ? <KindTabs kind={kind} onPick={open} /> : <PlainKinds kind={kind} onPick={open} />}
      <span class="dlg-close">
        <IconButton icon="close" label="Zavřít" testid="type-editor-close" onClick={() => close(s)} />
      </span>
    </header>
  );
}

function PlainKinds({ kind, onPick }: { kind: Kind; onPick: (id: Kind) => void }) {
  return (
    <span class="te-kinds" role="tablist">
      {KINDS.map(([id, label, on]) => (
        <button
          key={id}
          role="tab"
          data-testid={`type-kind-${id}`}
          aria-selected={id === kind}
          class={id === kind ? 'active' : ''}
          disabled={!on}
          onClick={() => id !== kind && onPick(id as Kind)}
          title={on ? label : `${label} přibudou s dalšími prvky`}
        >
          {label}
        </button>
      ))}
    </span>
  );
}

/** Záložka Trámy (S4a): seznam, náhled průřezu, vlastnosti typu. */
function BeamBody({ s, type }: { s: Session; type: BeamType }) {
  return (
    <div class="te-body">
      <BeamTypeList s={s} />
      <BeamTypePreview type={type} />
      <BeamTypeEditor key={type.id} s={s} type={type} />
    </div>
  );
}

/** Záložky s vlastním tělem (vikýře, schodiště, zábradlí, úpravy povrchů, povrchy, materiály). */
function OwnBody({ s, kind }: { s: Session; kind: Exclude<OwnKind, 'openings'> }) {
  if (kind === 'stairs') return <StairTypesBody s={s} />;
  if (kind === 'railings') return <RailingTypesBody s={s} />;
  if (kind === 'coverings') return <CoveringTypesBody s={s} />;
  if (kind === 'appearances') return <AppearanceTypesBody s={s} />;
  if (kind === 'labels') return <LabelTypesBody s={s} />;
  if (kind === 'materials') return <MaterialsTabBody s={s} />;
  return <DormerTypesBody s={s} />;
}

/** Patička kostry okna: Hotovo vpravo. */
function DoneFoot({ s }: { s: Session }) {
  return (
    <footer class="dlg-foot">
      <div class="dlg-foot-end">
        <Button kind="primary" testid="type-editor-done" onClick={() => close(s)}>
          Hotovo
        </Button>
      </div>
    </footer>
  );
}

/* Kostra s velkým náhledem zapisuje změny hned, patička s Hotovo tam není. */
export function TypeEditorDialog({ s }: { s: Session }) {
  useSession(s);
  const memory = useTypeEditorMemory(s);
  if (s.typeEditor === null) return null;
  const beam = s.model.beamTypes[s.typeEditor];
  const kind = kindOf(s, s.typeEditor);
  const shell = shellOf(s, kind);
  return (
    <div class="dialog-back" onMouseDown={(e) => e.target === e.currentTarget && close(s)}>
      <div
        class={`dialog dlg type-editor-dialog panel${shell ? ' te-shelled' : ''}`}
        role="dialog"
        aria-label="Editor typů"
        data-testid="type-editor-dialog"
        {...memory}
        onKeyDown={(e) => onKey(s, e, shell?.keep ?? null)}
      >
        {shell && <StrayKeys />}
        <Head s={s} kind={kind} shell={!!shell} />
        <div class="dlg-body te-wrap">
          {shell ? (
            shell.body
          ) : OWN.includes(kind) ? (
            <OwnBody s={s} kind={kind as Exclude<OwnKind, 'openings'>} />
          ) : (
            beam && <BeamBody s={s} type={beam} />
          )}
        </div>
        {!shell && <DoneFoot s={s} />}
      </div>
    </div>
  );
}
