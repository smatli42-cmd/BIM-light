// Základy v Editoru typů (docs/maketa-zaklady.md, E1–E3): seznam pasů, pohledy Řez, Roh a T, 3D a nabídka Nový ▾.
import { FOOTING_LIBRARY, type FootingType, type Id, type Model } from '@bim-light/core';
import type { Session } from '../../../session/session.ts';
import {
  footingThumb,
  planPicture,
  sectionPicture,
  solidPicture,
  templateTile,
  type FootingPicture,
} from '../../footing-picture/index.ts';
import type { MemberEditor } from '../member-types/MemberShell.tsx';
import { FOOTINGS_TAB } from '../member-types/tabs.ts';
import { TileButton } from '../shell/inputs.tsx';
import type { TypeGroup, TypeView } from '../shell/types.ts';
import { footingDefs, footingHelp, footingSize } from './footing-fields.ts';
import { footingSections } from './footing-sections.tsx';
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
    ...{ size: footingSize(t), thumb: footingThumb(t) },
  });
  return [{ id: 'strips', title: 'Pasy', chip: '', rows: types.map(row) }];
}

function views(m: Model, id: Id): TypeView[] {
  const t = m.footingTypes[id];
  if (!t) return [];
  const p: FootingPicture = { m, t };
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
};

function Templates({ s, close }: { s: Session; close: () => void }) {
  const create = (from: string) => {
    close();
    const r = s.run('footingType.create', { from });
    if (r.ok) s.typeEditor = r.created[0] ?? s.typeEditor;
    s.changed();
  };
  return (
    <>
      <section>
        <h5>Pasy</h5>
        <div class="fp-tiles-grid" style={{ '--cols': 3 }}>
          {FOOTING_LIBRARY.map((t) => (
            <TileButton
              key={t.key}
              testid={`type-template-${t.key}`}
              label={SHORT[t.key] ?? t.name}
              title={t.name}
              svg={templateTile(t.parts)}
              onClick={() => create(t.key)}
            />
          ))}
        </div>
      </section>
      <p>Klik založí nový typ podle vzoru a rovnou ho otevře. Části, osa a výšky se pak mění vpravo.</p>
    </>
  );
}

const count = (n: number) => `${n} ${n === 1 ? 'pas' : n > 1 && n < 5 ? 'pasy' : 'pasů'}`;

export const FOOTING_KIND: MemberEditor = {
  command: 'footingType',
  ids: 'footingIds',
  tab: FOOTINGS_TAB,
  types: (m) => m.footingTypes,
  pieces,
  holders: () => '',
  words: { count, pick: 'Vybrat pasy', picked: 'Pasy vybrané' },
  groups,
  memory: FOOTING_MEMORY,
  empty: 'Projekt zatím nemá typy základů – vzniknou s prvním pasem, nebo je vytvoř tlačítkem Nový.',
  defs: footingDefs,
  views,
  help: footingHelp,
  sections: footingSections,
  onPart: (s, id, d) => pickByKeys(s, s.model.footingTypes[id], d),
  create: (s, close) => <Templates s={s} close={close} />,
};
