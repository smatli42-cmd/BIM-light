// Základy v info boxu 3D okna (maketa T1): řádek Podlaží s volbou Jen základy a skupina Základy se součty betonu.
import { foundationSummary } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { active3d, isFoundationOnly, setFoundationOnly, setStoreys3D } from '../../view3d/state.ts';
import { storeysLabel } from '../../view3d/Controls3D.tsx';
import { Group, Row } from '../infopanel/parts.tsx';
import { dec, Info } from './fields.tsx';

const hasFoundation = (s: Session) => Object.keys(s.model.footings).length > 0;

/** Co 3D ukazuje; stejné volby má nabídka Pohled v liště 3D okna. */
export function Storeys3dRow({ s }: { s: Session }) {
  if (!hasFoundation(s)) return null;
  const only = isFoundationOnly(s);
  const ids = active3d(s).storeyIds;
  const pick = (v: string) => {
    if (v === 'foundation') return setFoundationOnly(s, true);
    if (only) setFoundationOnly(s, false);
    if (v === 'all' && ids) setStoreys3D(s, null);
  };
  return (
    <Row label="Podlaží">
      <select
        data-testid="ib-storeys-3d"
        value={only ? 'foundation' : ids ? 'some' : 'all'}
        onChange={(e) => pick(e.currentTarget.value)}
      >
        <option value="all">Všechna podlaží</option>
        {ids && !only && <option value="some">{storeysLabel(s)}</option>}
        <option value="foundation">Jen základy</option>
      </select>
    </Row>
  );
}

const count = (n: number, one: string, few: string, many: string) =>
  `${n} ${n === 1 ? one : n < 5 ? few : many}`;

/** Součty základů, když je 3D ukazuje samotné. */
export function FoundationGroup({ s }: { s: Session }) {
  if (!hasFoundation(s) || !isFoundationOnly(s)) return null;
  const f = foundationSummary(s.model);
  const sum = [
    ...(f.strips ? [count(f.strips, 'pas', 'pasy', 'pasů')] : []),
    ...(f.pads ? [count(f.pads, 'patka', 'patky', 'patek')] : []),
    ...(f.slabs === 1 ? ['deska'] : f.slabs ? [count(f.slabs, 'deska', 'desky', 'desek')] : []),
  ].join(', ');
  return (
    <Group s={s} k="zaklady" icon="footing" title="Základy" sum={sum}>
      {f.rows.map((r) => (
        <Info
          key={r.label}
          label={r.label}
          testid={`foundation-${r.label}`}
          value={`${dec(r.value)} ${r.unit}`}
        />
      ))}
    </Group>
  );
}
