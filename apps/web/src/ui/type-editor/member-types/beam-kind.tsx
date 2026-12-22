// Trámy v Editoru typů: seznam podle materiálu průřezu, pohledy a nabídka Nový ▾ se vzory z knihovny
// (docs/maketa-editor-typu-ostatni.md 2.4 a část 1).
import {
  BEAM_TYPE_LIBRARY,
  beamTypeHolders,
  isSteelProfile,
  STEEL_TYPE_LIBRARY,
  type BeamType,
  type Id,
  type Model,
} from '@bim-light/core';
import type { Session } from '../../../session/session.ts';
import { memberPicture } from '../../beam-panel/picture.ts';
import { endsPicture, sectionPicture, sectionThumb, solidPicture } from '../../beam-picture/index.ts';
import { panelStore } from '../../field-picture/panel-memory.ts';
import { TileButton } from '../shell/inputs.tsx';
import type { TypeGroup, TypeRow, TypeView } from '../shell/types.ts';
import { BEAMS_TAB } from '../type-kinds.ts';
import { beamDefs, beamHelp, materialText, sizeText } from './beam-fields.ts';
import { beamSections } from './beam-sections.tsx';
import type { MemberEditor } from './MemberShell.tsx';

const isSteel = (m: Model, t: BeamType) =>
  isSteelProfile(t.profile) || m.materials[t.materialId]?.category === 'Kov';
const isWood = (m: Model, t: BeamType) =>
  !isSteelProfile(t.profile) && m.materials[t.materialId]?.category === 'Dřevo';

const GROUPS: readonly (readonly [string, string, (m: Model, t: BeamType) => boolean])[] = [
  ['wood', 'Dřevěné', isWood],
  ['steel', 'Ocelové', isSteel],
  ['other', 'Ostatní', (m, t) => !isWood(m, t) && !isSteel(m, t)],
];

const pieces = (m: Model, id: Id) => beamTypeHolders(m, id).beams;

/** „nastavení krovu a 2 sloupky schodišť“. */
function holders(m: Model, id: Id): string {
  const { frames, stairPosts: n } = beamTypeHolders(m, id);
  const posts = n === 1 ? '1 sloupek schodiště' : `${n} ${n < 5 ? 'sloupky' : 'sloupků'} schodišť`;
  return [frames.length ? 'nastavení krovu' : '', n ? posts : ''].filter(Boolean).join(' a ');
}

function groups(m: Model): TypeGroup[] {
  const types = Object.values(m.beamTypes).sort((a, b) =>
    a.mark.localeCompare(b.mark, 'cs', { numeric: true }),
  );
  const row = (t: BeamType): TypeRow => ({
    ...{ id: t.id, mark: t.mark, name: t.name, count: pieces(m, t.id).length },
    size: `${sizeText(t)} mm · ${materialText(m, t)}`,
    thumb: sectionThumb(t),
  });
  return GROUPS.map(([id, title, own]) => ({
    ...{ id, title, chip: '' },
    rows: types.filter((t) => own(m, t)).map(row),
  }));
}

/** Klik kamkoli do stavby patří poli prvku krovu. */
const asRole = (svg: string) =>
  svg.replace(/^(<svg[^>]*>)([\s\S]*)<\/svg>$/, '$1<g data-d="role">$2</g></svg>');

function views(m: Model, id: Id): TypeView[] {
  const t = m.beamTypes[id];
  if (!t) return [];
  const sec = [t.width, t.height] as const;
  return [
    { id: 'pr', label: 'Průřez', draw: (z) => sectionPicture(m, t, z) },
    { id: 'zb', label: 'Z boku', draw: (z) => endsPicture(m, t, z) },
    {
      ...{ id: 'kr', label: 'V krovu' },
      draw: ({ w, h }) => asRole(memberPicture(t.role ?? 'beam', w, h, { sec, slope: 40, pad: 34 })),
    },
    { id: 'd3', label: '3D', draw: (z) => solidPicture(t, z) },
  ];
}

function create(s: Session, params: object, close: () => void) {
  close();
  const r = s.run('beamType.create', params);
  if (r.ok) s.typeEditor = r.created[0] ?? s.typeEditor;
  s.changed();
}

const OWN = { width: 100, height: 160 };

function Templates({ s, close }: { s: Session; close: () => void }) {
  const group = (title: string, list: readonly BeamType[]) => (
    <section>
      <h5>{title}</h5>
      <div class="fp-tiles-grid" style={{ '--cols': 6 }}>
        {list.map((t) => (
          <TileButton
            key={t.id}
            testid={`type-template-${t.source?.itemId ?? t.id}`}
            label={t.profile.kind === 'rect' ? sizeText(t) : t.name}
            title={t.name}
            svg={sectionThumb(t)}
            onClick={() => create(s, { template: t.source?.itemId }, close)}
          />
        ))}
      </div>
    </section>
  );
  return (
    <>
      {group('Řezivo C24', BEAM_TYPE_LIBRARY)}
      {group('Ocelové profily S235', STEEL_TYPE_LIBRARY)}
      <section>
        <h5>Bez vzoru</h5>
        <div class="fp-tiles-grid" style={{ '--cols': 6 }}>
          <TileButton
            testid="type-template-blank"
            label={`vlastní ${sizeText(OWN)}`}
            svg={sectionThumb({ ...OWN, profile: { kind: 'rect' } })}
            onClick={() => create(s, OWN, close)}
          />
        </div>
      </section>
      <p>Klik založí nový typ podle vzoru a rovnou ho otevře. Průřez a materiál se pak mění vpravo.</p>
    </>
  );
}

export const BEAM_KIND: MemberEditor = {
  command: 'beamType',
  ids: 'beamIds',
  tab: BEAMS_TAB,
  types: (m) => m.beamTypes,
  pieces,
  holders,
  groups,
  memory: panelStore('editor-typu-tramy', { open: ['sec'], tab: 'pr' }),
  empty: 'Projekt zatím nemá typy trámů – vytvoř typ tlačítkem Nový.',
  defs: beamDefs,
  views,
  help: beamHelp,
  sections: beamSections,
  create: (s, close) => <Templates s={s} close={close} />,
};
