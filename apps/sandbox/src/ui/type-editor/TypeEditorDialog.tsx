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
} from '@bim-light/core';
import { useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { IconButton } from '../icons/Icon.tsx';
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
import { roofDefaults } from '../../session/roof-defaults.ts';
import { RoofTypeEditor } from './RoofTypeEditor.tsx';
import { RoofTypeList, RoofTypePreview } from './RoofTypes.tsx';
import { WINDOWS_TAB, WindowTypesBody } from './WindowTypes.tsx';
import { DORMERS_TAB, DormerTypesBody } from './DormerTypes.tsx';
import { STAIRS_TAB, StairTypesBody } from './StairTypes.tsx';
import { RAILINGS_TAB, RailingTypesBody } from './RailingTypes.tsx';

type Kind = 'walls' | 'slabs' | 'roofs' | 'beams' | 'openings' | 'dormers' | 'stairs' | 'railings';
type OwnKind = 'openings' | 'dormers' | 'stairs' | 'railings';
const OWN: readonly Kind[] = ['openings', 'dormers', 'stairs', 'railings'];

/** Druhy typů v okně; stěny, desky, střechy a trámy krovu (S4a), ostatní přibudou se svými prvky. */
const KINDS: [string, string, boolean][] = [
  ['walls', 'Stěny', true],
  ['slabs', 'Desky', true],
  ['roofs', 'Střechy', true],
  ['beams', 'Trámy', true],
  ['openings', 'Okna a dveře', true],
  ['dormers', 'Vikýře', true],
  ['stairs', 'Schodiště', true],
  ['railings', 'Zábradlí', true],
];

export function openTypeEditor(s: Session, typeId?: string) {
  s.typeEditor = typeId ?? s.wallTypeId;
  s.changed();
}

function close(s: Session) {
  s.typeEditor = null;
  s.changed();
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

/** První typ druhu (u desek nosná deska z nástroje Deska, jinak první v seznamu). */
function firstOf(s: Session, kind: Kind): string | null {
  if (kind === 'openings') return Object.keys(s.model.windowTypes)[0] ?? WINDOWS_TAB;
  if (kind === 'dormers') return Object.keys(s.model.dormerTypes)[0] ?? DORMERS_TAB;
  if (kind === 'stairs') return Object.keys(s.model.stairTypes)[0] ?? STAIRS_TAB;
  if (kind === 'railings') return Object.keys(s.model.railingTypes)[0] ?? RAILINGS_TAB;
  if (kind === 'beams') return Object.keys(s.model.beamTypes)[0] ?? null;
  if (kind === 'roofs') return roofDefaults(s).typeId || null;
  if (kind === 'walls')
    return s.model.wallTypes[s.wallTypeId] ? s.wallTypeId : (Object.keys(s.model.wallTypes)[0] ?? null);
  return s.model.slabTypes[s.slab.typeId] ? s.slab.typeId : (Object.keys(s.model.slabTypes)[0] ?? null);
}

function Head({ s, kind }: { s: Session; kind: Kind }) {
  return (
    <div class="find-head">
      <strong>Editor typů</strong>
      <span class="te-kinds" role="tablist">
        {KINDS.map(([id, label, on]) => (
          <button
            key={id}
            role="tab"
            data-testid={`type-kind-${id}`}
            aria-selected={id === kind}
            class={id === kind ? 'active' : ''}
            disabled={!on}
            onClick={() => id !== kind && ((s.typeEditor = firstOf(s, id as Kind) ?? ''), s.changed())}
            title={on ? label : `${label} přibudou s dalšími prvky`}
          >
            {label}
          </button>
        ))}
      </span>
      <IconButton icon="close" label="Zavřít" testid="type-editor-close" onClick={() => close(s)} />
    </div>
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

/** Záložky s vlastním tělem (okna a dveře, vikýře). */
function OwnBody({ s, kind }: { s: Session; kind: OwnKind }) {
  if (kind === 'stairs') return <StairTypesBody s={s} />;
  if (kind === 'railings') return <RailingTypesBody s={s} />;
  return kind === 'openings' ? <WindowTypesBody s={s} /> : <DormerTypesBody s={s} />;
}

function kindOf(s: Session, id: string): Kind {
  if (id === WINDOWS_TAB || s.model.windowTypes[id]) return 'openings';
  if (id === DORMERS_TAB || s.model.dormerTypes[id]) return 'dormers';
  if (id === STAIRS_TAB || s.model.stairTypes[id]) return 'stairs';
  if (id === RAILINGS_TAB || s.model.railingTypes[id]) return 'railings';
  return s.model.slabTypes[id]
    ? 'slabs'
    : s.model.beamTypes[id]
      ? 'beams'
      : s.model.roofTypes[id]
        ? 'roofs'
        : 'walls';
}

export function TypeEditorDialog({ s }: { s: Session }) {
  useSession(s);
  const [sel, setSel] = useState<{ typeId: string; layer: number | null } | null>(null);
  if (s.typeEditor === null) return null;
  const slab = s.model.slabTypes[s.typeEditor];
  const beam = s.model.beamTypes[s.typeEditor];
  const roof = s.model.roofTypes[s.typeEditor];
  const kind = kindOf(s, s.typeEditor);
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
        class="dialog type-editor-dialog panel"
        role="dialog"
        aria-label="Editor typů"
        data-testid="type-editor-dialog"
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === 'Escape') close(s);
        }}
      >
        <Head s={s} kind={kind} />
        {OWN.includes(kind) ? (
          <OwnBody s={s} kind={kind as OwnKind} />
        ) : beam ? (
          <BeamBody s={s} type={beam} />
        ) : roof ? (
          <RoofBody s={s} type={roof} pick={pick} />
        ) : slab ? (
          <SlabBody s={s} type={slab} pick={pick} />
        ) : (
          <div class="te-body">
            <TypeList s={s} />
            {type ? <Preview s={s} typeId={type.id} pick={pick} /> : <div />}
            <div class="te-props">
              {type && <WallTypeEditor key={type.id} s={s} type={type} {...pick} />}
              {type && <TypePropsSection s={s} type={type} />}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
