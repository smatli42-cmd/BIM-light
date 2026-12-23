// Vikýře v Editoru typů: seznam, pohledy a nabídka Nový ▾ (docs/maketa-editor-typu-ostatni.md 2.7 a část 1).
import { dormerElements, type Id, type Model } from '@bim-light/core';
import type { Session } from '../../../session/session.ts';
import type { FieldHint } from '../../field-picture/active-field.ts';
import { panelStore } from '../../field-picture/panel-memory.ts';
import {
  DORMER_THUMB,
  frontPicture,
  sectionPicture,
  SHAPE_TILES,
  solidPicture,
} from '../../dormer-picture/index.ts';
import { DORMERS_TAB } from '../member-types/tabs.ts';
import type { MemberEditor } from '../member-types/MemberShell.tsx';
import { TileButton } from '../shell/inputs.tsx';
import type { TypeGroup, TypeView } from '../shell/types.ts';
import { dormerSections } from './dormer-sections.tsx';
import { dormerRow } from './pieces.ts';

const dormersOf = (m: Model, id: Id) => Object.values(m.dormers).filter((d) => d.settings.typeId === id);

function groups(m: Model): TypeGroup[] {
  const types = Object.values(m.dormerTypes).sort((a, b) =>
    a.mark.localeCompare(b.mark, 'cs', { numeric: true }),
  );
  const rows = types.map((t) => ({
    ...{ id: t.id, mark: t.mark, name: t.name, count: dormersOf(m, t.id).length },
    ...{ size: dormerRow(m, t), thumb: DORMER_THUMB },
  }));
  return [{ id: 'shed', title: 'Pultové', chip: '', rows }];
}

function views(m: Model, id: Id): TypeView[] {
  const t = m.dormerTypes[id];
  if (!t) return [];
  const p = { m, t };
  return [
    { id: 'd3', label: '3D', turns: true, draw: (z, _o, turn) => solidPicture(p, z, turn) },
    { id: 're', label: 'Řez', draw: (z) => sectionPicture(p, z) },
    { id: 'po', label: 'Pohled', draw: (z) => frontPicture(p, z) },
  ];
}

const HELP: Readonly<Record<string, FieldHint>> = {
  front: ['Čelo vikýře', 'typ stěny s oknem.'],
  side: ['Bočnice', 'typ trojúhelníkových stěn po stranách.'],
  roof: ['Střecha vikýře', 'stejná jako hlavní střecha, nebo vlastní typ.'],
};

function Templates({ s, close }: { s: Session; close: () => void }) {
  const create = () => {
    close();
    const r = s.run('dormerType.create', {});
    if (r.ok) s.typeEditor = r.created[0] ?? s.typeEditor;
    s.changed();
  };
  const tile = (id: 'shed' | 'gable' | 'hip', label: string) => (
    <TileButton
      testid={`type-template-${id}`}
      label={label}
      svg={SHAPE_TILES[id]}
      disabled={id !== 'shed'}
      onClick={create}
    />
  );
  return (
    <>
      <section>
        <h5>Vikýř</h5>
        <div class="fp-tiles-grid" style={{ '--cols': 3 }}>
          {tile('shed', 'pultový')}
          {tile('gable', 'sedlový')}
          {tile('hip', 'valbový')}
        </div>
      </section>
      <p>
        Klik založí typ s dřevěnou rámovou stěnou a střechou jako hlavní. Skladby pak vybereš vpravo. Sedlový
        a valbový zatím program neumí.
      </p>
    </>
  );
}

export const DORMER_KIND: MemberEditor = {
  command: 'dormerType',
  ids: 'dormerIds',
  tab: DORMERS_TAB,
  types: (m) => m.dormerTypes,
  pieces: (m, id) => dormersOf(m, id).map((d) => d.id),
  elements: (m, id) => dormerElements(m, id).map((e) => e.id),
  holders: () => '',
  groups,
  memory: panelStore('editor-typu-vikyr', { open: ['shape'], tab: 'd3' }),
  empty: 'Projekt zatím nemá typy vikýřů – vzniknou s prvním vikýřem, nebo je vytvoř tlačítkem Nový.',
  defs: () => [],
  views,
  help: () => HELP,
  sections: dormerSections,
  create: (s, close) => <Templates s={s} close={close} />,
};
