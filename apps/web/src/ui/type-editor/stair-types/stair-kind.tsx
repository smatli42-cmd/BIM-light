// Schodiště v Editoru typů: seznam, pohledy a nabídka Nový ▾ (docs/maketa-editor-typu-ostatni.md 2.6 a část 1).
import {
  STAIR_ASSEMBLY_LIBRARY,
  STAIR_TYPE_LIBRARY,
  type Id,
  type Model,
  type StairStructure,
  type StairType,
} from '@bim-light/core';
import type { Session } from '../../../session/session.ts';
import {
  planPicture,
  sectionPicture,
  solidPicture,
  SPIRAL_TILE,
  stairThumb,
  stepPicture,
  STRUCTURE_TILES,
  type StairPicture,
} from '../../stair-picture/index.ts';
import type { MemberEditor } from '../member-types/MemberShell.tsx';
import { TileButton } from '../shell/inputs.tsx';
import type { TypeGroup, TypeView } from '../shell/types.ts';
import { STAIRS_TAB } from '../member-types/tabs.ts';
import { floorsOf, stairsOf } from './floors.ts';
import { pickByKeys, STAIR_MEMORY } from './pick-part.ts';
import { stairDefs, stairHelp, stairRow } from './stair-fields.ts';
import { stairSections } from './stair-sections.tsx';

function groups(m: Model): TypeGroup[] {
  const types = Object.values(m.stairTypes).sort((a, b) =>
    a.mark.localeCompare(b.mark, 'cs', { numeric: true }),
  );
  const row = (t: StairType) => ({
    ...{ id: t.id, mark: t.mark, name: t.name, count: stairsOf(m, t.id).length },
    ...{ size: stairRow(m, t), thumb: stairThumb(t) },
  });
  return [{ id: 'stairs', title: 'Schodiště', chip: '', rows: types.map(row) }];
}

function views(m: Model, id: Id): TypeView[] {
  const t = m.stairTypes[id];
  if (!t) return [];
  const p: StairPicture = { m, t, floors: floorsOf(m, t) };
  return [
    { id: 're', label: 'Řez', draw: (z) => sectionPicture(p, z) },
    { id: 'st', label: 'Stupeň', draw: (z) => stepPicture(p, z) },
    { id: 'pl', label: 'Půdorys', draw: (z) => planPicture(p, z) },
    { id: 'd3', label: '3D', turns: true, draw: (z, _o, turn) => solidPicture(p, z, turn) },
  ];
}

/** Krátké názvy vzorů; „jednoduché“ typy jsou bez skladby, ostatní po dílech. */
const SIMPLE: Readonly<Record<StairStructure, string>> = {
  slab: 'monolitické',
  carriage: 'schodnice pod stupni',
  stringers: 'schodnice po stranách',
  cantilever: 'konzolové',
};
const ASSEMBLY: Readonly<Record<string, readonly [string, string]>> = {
  'zb-deska': ['ŽB deska', STRUCTURE_TILES.slab],
  'zb-deska-obklad': ['ŽB s obkladem', STRUCTURE_TILES.slab],
  bocnice: ['dvě bočnice', STRUCTURE_TILES.stringers],
  'stredove-pasy': ['středové pásy', STRUCTURE_TILES.carriage],
  vretenove: ['vřetenové', SPIRAL_TILE],
};

function Templates({ s, close }: { s: Session; close: () => void }) {
  const create = (params: object) => {
    close();
    const r = s.run('stairType.create', params);
    if (r.ok) s.typeEditor = r.created[0] ?? s.typeEditor;
    s.changed();
  };
  return (
    <>
      <section>
        <h5>Po dílech</h5>
        <div class="fp-tiles-grid" style={{ '--cols': 5 }}>
          {STAIR_ASSEMBLY_LIBRARY.map((a) => (
            <TileButton
              key={a.key}
              testid={`type-template-${a.key}`}
              label={ASSEMBLY[a.key]?.[0] ?? a.name}
              title={a.description}
              svg={ASSEMBLY[a.key]?.[1] ?? STRUCTURE_TILES.slab}
              onClick={() => create({ assembly: a.key })}
            />
          ))}
        </div>
      </section>
      <section>
        <h5>Jednoduché</h5>
        <div class="fp-tiles-grid" style={{ '--cols': 5 }}>
          {STAIR_TYPE_LIBRARY.map((t) => (
            <TileButton
              key={t.key}
              testid={`type-template-${t.key}`}
              label={SIMPLE[t.structure]}
              svg={STRUCTURE_TILES[t.structure]}
              onClick={() => create({ from: t.key })}
            />
          ))}
        </div>
      </section>
      <p>Klik založí nový typ podle vzoru a rovnou ho otevře. Díly, uložení a stupně se pak mění vpravo.</p>
    </>
  );
}

export const STAIR_KIND: MemberEditor = {
  command: 'stairType',
  ids: 'stairIds',
  tab: STAIRS_TAB,
  types: (m) => m.stairTypes,
  pieces: (m, id) => stairsOf(m, id).map((s) => s.id),
  holders: () => '',
  groups,
  memory: STAIR_MEMORY,
  empty: 'Projekt zatím nemá typy schodišť – vzniknou s prvním schodištěm, nebo je vytvoř tlačítkem Nový.',
  defs: stairDefs,
  views,
  help: stairHelp,
  sections: stairSections,
  onPart: (s, id, d) => pickByKeys(s, s.model.stairTypes[id], d),
  create: (s, close) => <Templates s={s} close={close} />,
};
