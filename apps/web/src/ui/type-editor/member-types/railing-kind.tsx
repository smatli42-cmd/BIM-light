// Zábradlí v Editoru typů: seznam, pohledy a nabídka Nový ▾ se vzory z knihovny
// (docs/maketa-editor-typu-ostatni.md 2.5 a část 1).
import { allRailings, RAILING_TYPE_LIBRARY, type Id, type Model, type RailingType } from '@bim-light/core';
import type { Session } from '../../../session/session.ts';
import { panelStore } from '../../field-picture/panel-memory.ts';
import {
  cutPicture,
  elevationPicture,
  railingThumb,
  solidPicture,
  stairPicture,
} from '../../railing-picture/index.ts';
import { RAILINGS_TAB } from '../RailingTypes.tsx';
import { TileButton } from '../shell/inputs.tsx';
import type { TypeGroup, TypeView } from '../shell/types.ts';
import type { MemberEditor } from './MemberShell.tsx';
import { railingDefs, railingHelp, railingRow } from './railing-fields.ts';
import { railingSections } from './railing-sections.tsx';

const pieces = (m: Model, id: Id): Id[] => allRailings(m).flatMap((r) => (r.typeId === id ? [r.id] : []));

function groups(m: Model): TypeGroup[] {
  const types = Object.values(m.railingTypes).sort((a, b) =>
    a.mark.localeCompare(b.mark, 'cs', { numeric: true }),
  );
  const row = (t: RailingType) => ({
    ...{ id: t.id, mark: t.mark, name: t.name, count: pieces(m, t.id).length },
    ...{ size: railingRow(t), thumb: railingThumb(t) },
  });
  return [{ id: 'railings', title: 'Zábradlí', chip: '', rows: types.map(row) }];
}

function views(m: Model, id: Id): TypeView[] {
  const t = m.railingTypes[id];
  if (!t) return [];
  return [
    { id: 'po', label: 'Pohled', draw: (z) => elevationPicture(t, z) },
    { id: 're', label: 'Řez', draw: (z) => cutPicture(t, z) },
    { id: 'sch', label: 'Na schodech', draw: (z) => stairPicture(t, z) },
    { id: 'd3', label: '3D', draw: (z) => solidPicture(t, z) },
  ];
}

function Templates({ s, close }: { s: Session; close: () => void }) {
  const create = (from: string) => {
    close();
    const r = s.run('railingType.create', { from });
    if (r.ok) s.typeEditor = r.created[0] ?? s.typeEditor;
    s.changed();
  };
  return (
    <>
      <section>
        <h5>Zábradlí</h5>
        <div class="fp-tiles-grid" style={{ '--cols': 6 }}>
          {RAILING_TYPE_LIBRARY.map((t) => (
            <TileButton
              key={t.key}
              testid={`type-template-${t.key}`}
              label={t.name}
              svg={railingThumb(t)}
              onClick={() => create(t.key)}
            />
          ))}
        </div>
      </section>
      <p>Klik založí nový typ podle vzoru a rovnou ho otevře. Madlo, sloupky a výplň se pak mění vpravo.</p>
    </>
  );
}

export const RAILING_KIND: MemberEditor = {
  command: 'railingType',
  ids: 'railingIds',
  tab: RAILINGS_TAB,
  types: (m) => m.railingTypes,
  pieces,
  holders: () => '',
  groups,
  memory: panelStore('editor-typu-zabradli', { open: ['fill'], tab: 'po' }),
  empty: 'Projekt zatím nemá typy zábradlí – vzniknou s prvním zábradlím, nebo je vytvoř tlačítkem Nový.',
  defs: railingDefs,
  views,
  help: railingHelp,
  sections: railingSections,
  create: (s, close) => <Templates s={s} close={close} />,
};
