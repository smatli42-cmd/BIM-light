// Okno Editor typů (rozhodnutí uživatele 2026-11-26, krok 1): jedno okno pro typy všech prvků –
// vlevo seznam, uprostřed náhled skladby, vpravo vrstvy a vlastnosti. Stěny, desky, střechy, trámy, okna
// a dveře, vikýře. Druh se pozná z vybraného typu (s.typeEditor). Mění model jen přes
// příkazy jádra (základ 6).
import {
  bandThickness,
  referenceDepth,
  typeHasCore,
  type BeamType,
  type RoofType,
  type SlabType,
  type WallType,
} from '@bim-light/core';
import { useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { IconButton } from '../icons/Icon.tsx';
import { Button } from '../kit/Button.tsx';
import { TypePropsSection } from '../infobox/WallProps.tsx';
import { useSession } from '../use-session.ts';
import { RefLineSelect } from '../WallFields.tsx';
import { TypeList } from './TypeList.tsx';
import { CompositionPreview } from './CompositionPreview.tsx';
import type { PreviewMode } from './preview-layout.ts';
import { SlabPreview } from './SlabPreview.tsx';
import { SlabTypeEditor } from './SlabTypeEditor.tsx';
import { SlabTypeList } from './SlabTypeList.tsx';
import { WallTypeEditor } from './WallTypeEditor.tsx';
import { BeamTypeEditor, BeamTypeList, BeamTypePreview } from './BeamTypes.tsx';
import { RoofTypeEditor } from './RoofTypeEditor.tsx';
import { RoofTypeList, RoofTypePreview } from './RoofTypes.tsx';
import { DormerTypesBody } from './DormerTypes.tsx';
import { StairTypesBody } from './StairTypes.tsx';
import { RailingTypesBody } from './RailingTypes.tsx';
import { CoveringTypesBody } from './CoveringTypes.tsx';
import { firstOf, kindOf, KINDS, OWN, type Kind, type OwnKind } from './type-kinds.ts';
import { KindTabs } from './KindTabs.tsx';
import { StrayKeys } from './shell/stray-keys.ts';
import { undoKey } from './shell/undo-key.ts';
import { keepWindowType, WindowShell } from './window-types/WindowShell.tsx';
import { keepLayerType, LayerShell } from './layer-types/LayerShell.tsx';
import type { LayerKind } from './layer-types/ctx.ts';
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

/** Druhy s velkým náhledem (kostra shell/): okna a dveře, stěny, desky a střechy zatím podle přepínače. */
function shellOf(s: Session, kind: Kind) {
  const layered = LAYERED[kind];
  if (kind === 'openings') return { keep: keepWindowType, body: <WindowShell s={s} /> };
  if (layered && flag('editor-typu-skladby'))
    return { keep: keepLayerType(layered), body: <LayerShell key={layered} s={s} kind={layered} /> };
  return null;
}

/** Vybraná vrstva (sdílí náhled a tabulka vrstev) a pohled náhledu. */
interface Pick {
  readonly selected: number | null;
  readonly onSelect: (layer: number | null) => void;
}

function Preview({ s, typeId, pick }: { s: Session; typeId: string; pick: Pick }) {
  const [mode, setMode] = useState<PreviewMode>('plan');
  const type = s.model.wallTypes[typeId];
  const band = type?.bands[0];
  if (!type || !band) return null;
  const hasCore = typeHasCore(type);
  const refLine = s.wallRefLine === 'core-face' && !hasCore ? 'face' : s.wallRefLine;
  return (
    <div class="te-preview">
      <CompositionPreview
        model={s.model}
        layers={band.layers}
        refDepth={referenceDepth(band, refLine)}
        mode={mode}
        onMode={setMode}
        selected={pick.selected}
        onSelect={pick.onSelect}
      />
      <p>
        Tloušťka celkem <strong>{bandThickness(band)} mm</strong> · vrstev {band.layers.length}
      </p>
      <RefLineSelect
        label="Referenční čára (náhled, nové stěny)"
        value={refLine}
        testid="type-refline"
        coreAllowed={hasCore}
        onPick={(v) => ((s.wallRefLine = v), s.changed())}
      />
    </div>
  );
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

/** Záložka Desky: seznam podle funkce, náhled řezu deskou, vlastnosti a vrstvy. */
function SlabBody({ s, type, pick }: { s: Session; type: SlabType; pick: Pick }) {
  return (
    <div class="te-body">
      <SlabTypeList s={s} />
      <SlabPreview s={s} type={type} {...pick} />
      <div class="te-props">
        <SlabTypeEditor key={type.id} s={s} type={type} {...pick} />
      </div>
    </div>
  );
}

/** Záložka Střechy (hlášení uživatele 2026-11-28): seznam, náhled řezu skladbou, vlastnosti a vrstvy. */
function RoofBody({ s, type, pick }: { s: Session; type: RoofType; pick: Pick }) {
  return (
    <div class="te-body">
      <RoofTypeList s={s} />
      <RoofTypePreview s={s} type={type} {...pick} />
      <div class="te-props">
        <RoofTypeEditor key={type.id} s={s} type={type} {...pick} />
      </div>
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

/** Záložka Stěny: seznam, náhled skladby, vlastnosti typu. */
function WallBody({ s, type, pick }: { s: Session; type: WallType | undefined; pick: Pick }) {
  return (
    <div class="te-body">
      <TypeList s={s} />
      {type ? <Preview s={s} typeId={type.id} pick={pick} /> : <div />}
      <div class="te-props">
        {type && <WallTypeEditor key={type.id} s={s} type={type} {...pick} />}
        {type && <TypePropsSection s={s} type={type} />}
      </div>
    </div>
  );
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

/* Okna a dveře mají vlastní kostru s velkým náhledem: změny platí hned, patička s Hotovo tam není. */
export function TypeEditorDialog({ s }: { s: Session }) {
  useSession(s);
  const [sel, setSel] = useState<{ typeId: string; layer: number | null } | null>(null);
  const memory = useTypeEditorMemory(s);
  if (s.typeEditor === null) return null;
  const slab = s.model.slabTypes[s.typeEditor];
  const beam = s.model.beamTypes[s.typeEditor];
  const roof = s.model.roofTypes[s.typeEditor];
  const kind = kindOf(s, s.typeEditor);
  const shell = shellOf(s, kind);
  const type =
    slab || roof ? undefined : (s.model.wallTypes[s.typeEditor] ?? Object.values(s.model.wallTypes)[0]);
  const id = slab?.id ?? roof?.id ?? type?.id;
  const pick: Pick = {
    selected: id && sel?.typeId === id ? sel.layer : null,
    onSelect: (layer) => id && setSel({ typeId: id, layer }),
  };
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
          ) : beam ? (
            <BeamBody s={s} type={beam} />
          ) : roof ? (
            <RoofBody s={s} type={roof} pick={pick} />
          ) : slab ? (
            <SlabBody s={s} type={slab} pick={pick} />
          ) : (
            <WallBody s={s} type={type} pick={pick} />
          )}
        </div>
        {!shell && <DoneFoot s={s} />}
      </div>
    </div>
  );
}
