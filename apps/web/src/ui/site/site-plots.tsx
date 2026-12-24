// Info box situace: vztah parcel ke stavbě a nabídka sousedních (navrh-situace 6.6).
import {
  landKindName,
  landUseName,
  suggestedNeighbours,
  type Parcel,
  type ParcelRole,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Group, Row } from '../infopanel/parts.tsx';
import { Button } from '../kit/Button.tsx';
import { cz, Value } from '../terrain/parts.tsx';

const ROLES: readonly (readonly [ParcelRole | '', string])[] = [
  ['', 'žádný'],
  ['subject', 'řešený'],
  ['affected', 'dotčený'],
  ['neighbour', 'sousední'],
];

const rolesText = (list: readonly Parcel[]) => {
  const n = (r: ParcelRole) => list.filter((p) => p.role === r).length;
  const parts = [
    [n('subject'), n('subject') > 1 && n('subject') < 5 ? 'řešené' : 'řešený'],
    [n('affected'), n('affected') > 1 && n('affected') < 5 ? 'dotčené' : 'dotčený'],
    [n('neighbour'), n('neighbour') >= 5 ? 'sousedních' : 'sousední'],
  ] as const;
  return parts.flatMap(([k, t]) => (k ? [`${k} ${t}`] : [])).join(', ') || 'žádný není označený';
};

/** Nabídka sousedních pozemků podle společné hranice s řešeným. */
function Suggested({ s }: { s: Session }) {
  const ids = suggestedNeighbours(s.model.site);
  if (!ids.length) return null;
  const names = ids.map((id) => s.model.site?.parcels.find((p) => p.id === id)?.number ?? '').sort();
  return (
    <div class="sp-suggest" data-testid="site-suggested">
      <p class="tw-hint">
        Společnou hranici s řešeným má{names.length > 1 ? 'jí' : ''}: <b>{names.join(', ')}</b>
      </p>
      <Button
        small
        testid="site-suggested-mark"
        onClick={() => s.run('site.setParcelRole', { parcelIds: ids, role: 'neighbour' })}
      >
        Označit jako sousední
      </Button>
    </div>
  );
}

/** Vztah parcely ke stavbě. */
export function ParcelRoleSelect({ s, p }: { s: Session; p: Parcel }) {
  return (
    <select
      data-testid="parcel-role"
      value={p.role ?? ''}
      onChange={(e) =>
        s.run('site.setParcelRole', { parcelIds: [p.id], role: e.currentTarget.value || null })
      }
    >
      {ROLES.map(([k, t]) => (
        <option key={k} value={k}>
          {t}
        </option>
      ))}
    </select>
  );
}

export function Plots({ s, p, table }: { s: Session; p: Parcel | null; table: () => void }) {
  const parcels = s.model.site?.parcels ?? [];
  if (!parcels.length) return null;
  const kind = p && [landKindName(p.landKind), landUseName(p.landUse)].filter(Boolean).join(', ');
  return (
    <Group
      s={s}
      k={p ? 'sit-vztah' : 'sit-pozemky'}
      icon="map-pin"
      title={p ? 'Vztah ke stavbě' : 'Pozemky'}
      sum={rolesText(parcels)}
    >
      {p ? (
        <>
          <Row label="Vztah">
            <ParcelRoleSelect s={s} p={p} />
          </Row>
          {p.areaM2 !== null && <Value label="Výměra">{cz(p.areaM2, 0)} m²</Value>}
          {kind && <p class="tw-hint">{kind}</p>}
        </>
      ) : (
        <p class="tw-hint">Klikni na parcelu a zvol její vztah ke stavbě.</p>
      )}
      <Suggested s={s} />
      <Button small testid="plot-table-open" onClick={table}>
        Tabulka pozemků
      </Button>
    </Group>
  );
}
