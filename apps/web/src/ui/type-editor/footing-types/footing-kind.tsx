// Základy v Editoru typů (docs/maketa-zaklady.md, E1–E4): seznam pasů a patek, pohledy Řez, Roh a T
// nebo Půdorys, 3D a nabídka Nový ▾.
import { FOOTING_LIBRARY, isPad, type FootingType, type Id, type Model } from '@bim-light/core';
import type { Session } from '../../../session/session.ts';
import {
  footingThumb,
  padPlan,
  padSection,
  padSolid,
  planPicture,
  sectionPicture,
  solidPicture,
  templateTile,
  type FootingPicture,
} from '../../footing-picture/index.ts';
import type { MemberEditor } from '../member-types/MemberShell.tsx';
import { FOOTINGS_TAB } from '../member-types/tabs.ts';
import { TileButton } from '../shell/inputs.tsx';
import type { FieldDef } from '../shell/kind.ts';
import type { TypeGroup, TypeView } from '../shell/types.ts';
import { footingDefs, footingHelp, footingSize } from './footing-fields.ts';
import { footingSections } from './footing-sections.tsx';
import { padDefs, padHelp, padSizeText } from './pad-fields.ts';
import { padSections } from './pad-sections.tsx';
import { FOOTING_MEMORY, pickByKeys } from './pick-part.ts';

const pieces = (m: Model, id: Id): Id[] =>
  Object.values(m.footings)
    .filter((f) => f.typeId === id)
    .map((f) => f.id);

function groups(m: Model): TypeGroup[] {
  const types = Object.values(m.footingTypes).sort((a, b) =>
    a.mark.localeCompare(b.mark, 'cs', { numeric: true }),
  );
  const row = (t: FootingType) => ({
    ...{ id: t.id, mark: t.mark, name: t.name, count: pieces(m, t.id).length },
    ...{ size: isPad(t) ? padSizeText(m, t) : footingSize(t), thumb: footingThumb(t) },
  });
  const pads = types.filter(isPad);
  return [
    { id: 'strips', title: 'Pasy', chip: '', rows: types.filter((t) => !isPad(t)).map(row) },
    ...(pads.length ? [{ id: 'pads', title: 'Patky', chip: '', rows: pads.map(row) }] : []),
  ];
}

function views(m: Model, id: Id): TypeView[] {
  const t = m.footingTypes[id];
  if (!t) return [];
  const p: FootingPicture = { m, t };
  if (isPad(t))
    return [
      { id: 're', label: 'Řez', draw: (z) => padSection(p, z) },
      { id: 'pu', label: 'Půdorys', draw: (z) => padPlan(p, z) },
      { id: 'd3', label: '3D', turns: true, draw: (z, _o, turn) => padSolid(p, z, turn) },
    ];
  return [
    { id: 're', label: 'Řez', draw: (z) => sectionPicture(p, z) },
    { id: 'pu', label: 'Roh a T', draw: (z) => planPicture(p, z) },
    { id: 'd3', label: '3D', turns: true, draw: (z, _o, turn) => solidPicture(p, z, turn) },
  ];
}

/** Krátké názvy vzorů z knihovny. */
const SHORT: Readonly<Record<string, string>> = {
  'strip-600-blocks': '600 s bedněním',
  'strip-400': '400 bez bednění',
  'strip-800-step': 'stupňovitý 800',
  'pad-500': '500 × 500',
  'pad-900-step': 'stupňovitá 900',
};

const TEMPLATE_GROUPS = [
  ['strip', 'Pasy'],
  ['pad', 'Patky'],
] as const;

function Templates({ s, close }: { s: Session; close: () => void }) {
  const create = (from: string) => {
    close();
    const r = s.run('footingType.create', { from });
    if (r.ok) s.typeEditor = r.created[0] ?? s.typeEditor;
    s.changed();
  };
  return (
    <>
      {TEMPLATE_GROUPS.map(([shape, title]) => (
        <section key={shape}>
          <h5>{title}</h5>
          <div class="fp-tiles-grid" style={{ '--cols': 3 }}>
            {FOOTING_LIBRARY.filter((t) => (t.shape ?? 'strip') === shape).map((t) => (
              <TileButton
                key={t.key}
                testid={`type-template-${t.key}`}
                label={SHORT[t.key] ?? t.name}
                title={t.name}
                svg={templateTile(t.parts, shape)}
                onClick={() => create(t.key)}
              />
            ))}
          </div>
        </section>
      ))}
      <p>Klik založí nový typ podle vzoru a rovnou ho otevře. Části, rozměry a výšky se pak mění vpravo.</p>
    </>
  );
}

const count = (one: string, few: string, many: string) => (n: number) =>
  `${n} ${n === 1 ? one : n > 1 && n < 5 ? few : many}`;
const STRIP_WORDS = { count: count('pas', 'pasy', 'pasů'), pick: 'Vybrat pasy', picked: 'Pasy vybrané' };
const PAD_WORDS = { count: count('patka', 'patky', 'patek'), pick: 'Vybrat patky', picked: 'Patky vybrané' };

const padType = (m: Model, id: Id): FootingType | null => {
  const t = m.footingTypes[id];
  return t && isPad(t) ? t : null;
};

const defs = (m: Model, id: Id): FieldDef[] => {
  const t = padType(m, id);
  if (!t) return footingDefs(m, id);
  return padDefs(t).map((d) => ({
    ...d,
    command: 'footingType.update',
    params: (v) => ({ typeId: id, ...d.params(v) }),
  }));
};

export const FOOTING_KIND: MemberEditor = {
  command: 'footingType',
  ownGroupOnly: true,
  ids: 'footingIds',
  tab: FOOTINGS_TAB,
  types: (m) => m.footingTypes,
  pieces,
  holders: () => '',
  words: (m, id) => (padType(m, id) ? PAD_WORDS : STRIP_WORDS),
  groups,
  memory: FOOTING_MEMORY,
  empty: 'Projekt zatím nemá typy základů – vzniknou s prvním pasem, nebo je vytvoř tlačítkem Nový.',
  defs,
  views,
  help: (m, id) => {
    const t = padType(m, id);
    return t ? padHelp(pieces(m, id).length, t) : footingHelp(m, id);
  },
  sections: (c) => {
    const t = padType(c.m, c.id);
    return t ? padSections(c, t) : footingSections(c);
  },
  onPart: (s, id, d) => {
    if (!padType(s.model, id)) pickByKeys(s, s.model.footingTypes[id], d);
  },
  create: (s, close) => <Templates s={s} close={close} />,
};
