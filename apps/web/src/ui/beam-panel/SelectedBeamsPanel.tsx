// Panel vybraných trámů (maketa panelu trámů, varianta A): hlava, pruhy, připnutý náhled (u více trámů dlaždice
// prvků s počty) a sekce se souhrnem v pořadí podle četnosti změn. Všechny změny jsou příkazy jádra.
import { BEAM_END_CUT_NAMES, type Beam } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { selectIds } from '../../session/groups.ts';
import { dec1, mm } from '../field-picture/drawing.ts';
import type { Drafts } from '../field-picture/FieldScope.tsx';
import { panelStore } from '../field-picture/panel-memory.ts';
import { Btn, Fold } from '../field-picture/parts.tsx';
import { Preview } from '../field-picture/Preview.tsx';
import { BackToGroup } from '../group-edit/MemberList.tsx';
import type { IconName } from '../icons/paths.ts';
import { Icon } from '../icons/Icon.tsx';
import { common, draftBeam, sectionView, trussView } from './beam-view.ts';
import { BeamsHead, roleCounts, Strips } from './Header.tsx';
import { BoxFoot } from './BoxFoot.tsx';
import { beamLayers } from './layers.tsx';
import { RoleGrid } from './RoleGrid.tsx';
import {
  AxisSection,
  axisSummary,
  CutsSection,
  geomSummary,
  GeomSection,
  TypeSection,
  type Update,
} from './sections-beam.tsx';
import {
  ArraySection,
  BraceSection,
  bracePlaces,
  collarHeights,
  CollarSection,
  dirText,
  TrussSection,
  type ArrayChoice,
} from './sections-member.tsx';
import { ViewSection, viewSummary } from './sections-view.tsx';
import { SHORT_NAMES } from './texts.ts';

const memory = panelStore('tramy', { open: ['type', 'brace', 'collar'], tab: 'axo' });

interface Section {
  readonly id: string;
  readonly icon: IconName;
  readonly title: string;
  readonly sum: string;
  readonly body: preact.ComponentChildren;
}

const typeSummary = (s: Session, beams: readonly Beam[]): string => {
  const role = common(beams.map((b) => b.role));
  const typeId = common(beams.map((b) => b.typeId));
  const type = typeId === null ? undefined : s.model.beamTypes[typeId];
  return `${role ? SHORT_NAMES[role] : 'různé prvky'} · ${type?.name ?? 'různé typy'}`;
};

/** Pásek nebo Kleštiny: jen když jsou vybrané samé pásky / kleštiny (jako dnes). */
function memberSections(s: Session, beams: Beam[]): Section[] {
  const places = bracePlaces(s, beams);
  const heights = collarHeights(beams);
  if (places) {
    const [foot, angle] = [common(places.map((p) => p.footHeight)), common(places.map((p) => p.angle))];
    const sum = foot === null || angle === null ? 'různé' : `${mm(foot)} mm · ${dec1(angle)}°`;
    const body = <BraceSection s={s} beams={beams} places={places} />;
    return [{ id: 'brace', icon: 'member-joint', title: 'Pásek', sum, body }];
  }
  if (!heights) return [];
  const z = common(heights);
  const sum = z === null ? 'různé výšky' : `osa ${mm(z)} mm nad podlažím`;
  const body = <CollarSection s={s} beams={beams} heights={heights} />;
  return [{ id: 'collar', icon: 'member-joint', title: 'Kleštiny', sum, body }];
}

function singleSections(s: Session, b: Beam, update: Update): Section[] {
  const cut = (c: Beam['startCut']) => BEAM_END_CUT_NAMES[c?.kind ?? 'square'];
  return [
    {
      id: 'cuts',
      icon: 'part-cut',
      title: 'Zakončení',
      sum: `A ${cut(b.startCut)} · B ${cut(b.endCut)}`,
      body: <CutsSection s={s} b={b} />,
    },
    {
      id: 'geom',
      icon: 'tpl-measure',
      title: 'Délka a výšky',
      sum: geomSummary(b),
      body: <GeomSection s={s} b={b} update={update} />,
    },
  ];
}

function trussSections(s: Session, b: Beam): Section[] {
  const t = trussView(s.model, b);
  if (!t) return [];
  const sum = `${t.beams} trámů · ${mm(t.along)} mm od začátku`;
  return [{ id: 'truss', icon: 'tpl-link', title: 'Plná vazba', sum, body: <TrussSection s={s} t={t} /> }];
}

function sections(
  s: Session,
  beams: Beam[],
  drafts: Drafts,
  array: { value: ArrayChoice; onChange: (v: ArrayChoice) => void },
): Section[] {
  const [first] = beams as [Beam, ...Beam[]];
  const one = beams.length === 1 ? first : null;
  const update: Update = (p) => s.run('beam.update', { beamIds: beams.map((b) => b.id), ...p });
  const { dir, spacing } = array.value;
  return [
    {
      id: 'type',
      icon: 'tpl',
      title: 'Prvek a průřez',
      sum: typeSummary(s, beams),
      body: <TypeSection s={s} beams={beams} update={update} />,
    },
    ...memberSections(s, beams),
    ...(one ? singleSections(s, one, update) : []),
    {
      id: 'axis',
      icon: 'place-center',
      title: 'Zarovnání a natočení',
      sum: axisSummary(beams),
      body: (
        <AxisSection beams={beams} sec={sectionView(s.model, draftBeam(first, drafts))} update={update} />
      ),
    },
    ...(one ? trussSections(s, one) : []),
    {
      id: 'array',
      icon: 'array',
      title: 'Kopie v rozteči',
      sum: `${dirText(dir)} · po ${mm(spacing)} mm`,
      body: <ArraySection s={s} {...array} />,
    },
    {
      id: 'view',
      icon: 'eye',
      title: 'Výběr a zobrazení',
      sum: viewSummary(s, beams.length),
      body: <ViewSection s={s} single={!!one} />,
    },
  ];
}

/** Klik na dlaždici s počtem: vybrané zůstanou jen trámy toho prvku. */
function narrow(s: Session, beams: readonly Beam[], role: Beam['role']) {
  const ids = beams.filter((b) => b.role === role).map((b) => b.id);
  selectIds(s, ids);
  s.changed();
}

const DeleteFoot = ({ s, beams }: { s: Session; beams: readonly Beam[] }) => (
  <div class="fp-foot">
    <Btn
      testid="beam-delete"
      kind="danger"
      onClick={() => s.run('selection.delete', { beamIds: beams.map((b) => b.id) })}
    >
      <Icon name="trash" size={15} /> Smazat <kbd>Del</kbd>
    </Btn>
  </div>
);

interface PanelProps {
  readonly s: Session;
  readonly beams: Beam[];
  readonly drafts: Drafts;
  /** Volba kopií v rozteči; drží ji BeamPanel, aby přežila změnu výběru. */
  readonly array: ArrayChoice;
  readonly setArray: (a: ArrayChoice) => void;
}

export function SelectedBeamsPanel({ s, beams, drafts, array, setArray }: PanelProps) {
  const [first] = beams;
  if (!first) return null;
  const { open, tab } = memory.get();
  return (
    <>
      <BackToGroup s={s} />
      <BeamsHead s={s} beams={beams} />
      <Strips s={s} beams={beams} />
      {beams.length > 1 ? (
        <div class="fp-preview counts">
          <RoleGrid
            testid="beam-counts"
            value={null}
            counts={roleCounts(beams)}
            onPick={(r) => narrow(s, beams, r)}
          />
        </div>
      ) : (
        <Preview
          layers={beamLayers(s.model, first, drafts, array)}
          tab={tab}
          onTab={(t) => (memory.setTab(t), s.changed())}
        />
      )}
      <div class="fp-scroll">
        {sections(s, beams, drafts, { value: array, onChange: setArray }).map(({ body, ...x }) => (
          <Fold
            key={x.id}
            {...x}
            open={open.includes(x.id)}
            onToggle={() => (memory.toggle(x.id), s.changed())}
          >
            {body}
          </Fold>
        ))}
        <BoxFoot s={s} beams={beams} />
        <DeleteFoot s={s} beams={beams} />
      </div>
    </>
  );
}
