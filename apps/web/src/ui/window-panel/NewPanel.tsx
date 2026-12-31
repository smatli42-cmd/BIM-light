// Info panel nástroje Okno, Dveře a Střešní okno: co se vloží (docs/maketa-editor-typu.md, pravidlo 7) – typ nebo
// šablona, parapet a stav nových kusů, náhled a souhrn typu. Šablona se do projektu zkopíruje prvním vložením.
import { ROOF_WINDOW_TEMPLATES, typeOfTemplate, type WindowKind, type WindowType } from '@bim-light/core';
import { roofWindowDefaults, roofWindowTypeValue } from '../../session/roof-window-defaults.ts';
import { newStatusChoice, pickNewStatus, type NewStatusChoice } from '../../session/new-status.ts';
import type { Session } from '../../session/session.ts';
import { newStatusOptions } from '../infobox/NewStatus.tsx';
import { placedChoice, windowUi } from '../../session/window-state.ts';
import type { Drafts } from '../field-picture/FieldScope.tsx';
import { NumField } from '../field-picture/NumField.tsx';
import { panelStore } from '../field-picture/panel-memory.ts';
import { Pick, Row } from '../field-picture/parts.tsx';
import { Preview } from '../field-picture/Preview.tsx';
import { Icon } from '../icons/Icon.tsx';
import { Check } from '../type-editor/shell/inputs.tsx';
import { sampleType } from '../window-picture/tiles.ts';
import { Head, Sections, TileRow, TypeField, type PanelSection, type TypeOptions } from './parts.tsx';
import { ANCHORS, STATUS, typeGroups, typeParam } from './PieceSection.tsx';
import { shownType, sizeText, type NewKind } from './pieces.ts';
import { typeSection } from './TypeSection.tsx';
import { panelLayers } from './views.ts';

const memory = panelStore('okna-nove', { open: ['new'], tab: 'el' });

const TITLES = { window: 'Nové okno', door: 'Nové dveře', roof: 'Nové střešní okno' } as const;

interface Choice {
  readonly value: string;
  readonly type: WindowType;
}

/** Typ, který nástroj vloží, a jeho hodnota v nabídce. */
function choiceOf(s: Session, kind: NewKind): Choice {
  if (kind === 'roof') {
    const v = roofWindowTypeValue(s, roofWindowDefaults(s).type);
    const own = s.model.windowTypes[v];
    return own ? { value: `t:${v}`, type: own } : fromTemplate(s, v);
  }
  const c = placedChoice(s, kind);
  if ('template' in c) return fromTemplate(s, c.template);
  return { value: `t:${c.typeId}`, type: s.model.windowTypes[c.typeId] as WindowType };
}

/** Šablona, ze které už v projektu typ je, vloží ten typ. */
function fromTemplate(s: Session, key: string): Choice {
  const own = typeOfTemplate(s.model, key);
  return own ? { value: `t:${own.id}`, type: own } : { value: `s:${key}`, type: template(key) };
}

const samples = new Map<string, WindowType>();
function template(key: string): WindowType {
  const t = samples.get(key) ?? sampleType(key);
  samples.set(key, t);
  return t;
}

/** Volba typu; střešní typ v nástroji Okno přepne na nástroj Střešní okno (o hostiteli rozhoduje typ). */
function pickType(s: Session, kind: NewKind, v: string) {
  const roof = v.startsWith('t:')
    ? !!s.model.windowTypes[v.slice(2)]?.roof
    : ROOF_WINDOW_TEMPLATES.some((t) => t.key === v.slice(2));
  if (roof) {
    roofWindowDefaults(s).type = v.slice(2);
    if (kind === 'roof') return s.changed();
    s.setTool('roofWindow');
    s.toast('Střešní okno jde jen do střechy – klikni do šikmé plochy střechy', 'ok');
    return;
  }
  const u = windowUi(s);
  if (kind !== 'roof') u.choice[kind] = typeParam(v);
  u.sill = null;
  s.changed();
}

function groupsOf(s: Session, kind: NewKind): TypeOptions[] {
  const own = typeGroups(s.model, kind);
  if (kind !== 'window') return own;
  const items = typeGroups(s.model, 'roof').flatMap((g) => g.items);
  return [...own, { head: 'Střešní okna (do střechy)', items }];
}

const StatusRow = ({ s }: { s: Session }) => (
  <Row label="Stav">
    <Pick
      testid="new-status"
      value={newStatusChoice(s)}
      options={newStatusOptions(s, STATUS)}
      onPick={(v) => pickNewStatus(s, v as NewStatusChoice)}
    />
  </Row>
);

function WallFields({ s, kind, type }: { s: Session; kind: WindowKind; type: WindowType }) {
  const u = windowUi(s);
  return (
    <>
      {kind === 'window' && (
        <Row label="Parapet" k="sill" v="sc">
          <NumField
            testid="window-sill"
            value={u.sill ?? type.sill}
            onSet={(v) => ((u.sill = Math.max(0, v)), s.changed())}
          />
        </Row>
      )}
      <StatusRow s={s} />
      <TileRow label="Otevírání" note="mezerník" k="op" v="el">
        <button
          type="button"
          class="fp-tile"
          data-testid="new-window-mirror"
          aria-pressed={u.mirror}
          title="Zrcadlit levé ↔ pravé – mezerník"
          onClick={() => ((u.mirror = !u.mirror), s.changed())}
        >
          <span class="fp-tile-pic wnp-flip">
            <Icon name="mirror" size={26} />
          </span>
          <span class="fp-tile-name">zrcadlit</span>
        </button>
      </TileRow>
      <p class="fp-note">Klikni na stěnu. Strana kurzoru určí, kam se otevírá.</p>
    </>
  );
}

function RoofFields({ s }: { s: Session }) {
  const d = roofWindowDefaults(s);
  const set = (p: Partial<typeof d>) => (Object.assign(d, p), s.changed());
  return (
    <>
      <Row label="Spodní hrana nad podlahou" k="sill" v="sc">
        <NumField
          testid="window-sill"
          value={d.sill ?? 0}
          onSet={(v) => set({ sill: v > 0 ? v : null })}
          empty={{ text: 'z kliknutí', words: true, on: d.sill === null, onClear: () => set({ sill: null }) }}
        />
      </Row>
      <Row label="Při změně střechy">
        <Pick
          testid="roof-window-anchor"
          value={d.anchor}
          options={ANCHORS}
          onPick={(v) => set({ anchor: v as typeof d.anchor })}
        />
      </Row>
      <Check
        testid="roof-window-new-fit"
        label="Do pole mezi krokve"
        on={d.fitRafters}
        onSet={(fitRafters) => set({ fitRafters })}
      />
      <StatusRow s={s} />
      <p class="fp-note">Klikni do šikmé plochy střechy – střed okna bude v bodě kliknutí.</p>
    </>
  );
}

/** Kopie typu, kterou budou mít další vložené kusy. */
function copyForNew(s: Session, kind: NewKind, type: WindowType) {
  const r = s.run('windowType.duplicate', { typeId: type.id });
  const id = r.ok ? r.created[0] : undefined;
  if (id) pickType(s, kind, `t:${id}`);
}

export function NewPanel({ s, kind, drafts }: { s: Session; kind: NewKind; drafts: Drafts }) {
  const { value, type } = choiceOf(s, kind);
  const u = windowUi(s);
  const wall = kind !== 'roof';
  const sill = wall ? (kind === 'window' ? u.sill : null) : roofWindowDefaults(s).sill;
  const shown = shownType(type, { sill, overlap: null, mirror: wall && u.mirror }, drafts);
  const what: PanelSection = {
    id: 'new',
    icon: 'tpl-plus',
    title: 'Co vkládám',
    sum: [type.mark || type.name, sizeText(type)].join(' · '),
    body: (
      <>
        <TypeField
          testid="new-window-type"
          note="typy v projektu, šablony"
          value={value}
          current={type}
          groups={groupsOf(s, kind)}
          onPick={(v) => pickType(s, kind, v)}
        />
        {wall ? <WallFields s={s} kind={kind} type={type} /> : <RoofFields s={s} />}
      </>
    ),
  };
  const copy = { label: 'Kopie typu pro nové kusy', run: () => copyForNew(s, kind, type) };
  return (
    <>
      <Head type={shown} title={TITLES[kind]}>
        {wall ? 'klikni na stěnu · mezerník zrcadlí' : 'klikni do šikmé plochy střechy'}
      </Head>
      <Preview
        layers={panelLayers(shown)}
        tab={memory.get().tab}
        onTab={(t) => (memory.setTab(t), s.changed())}
      />
      <div class="fp-scroll">
        <Sections s={s} memory={memory} list={[what, typeSection(s, type, copy, true)]} />
      </div>
    </>
  );
}
