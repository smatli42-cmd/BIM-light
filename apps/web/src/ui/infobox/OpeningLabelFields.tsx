// Info box okna / dveří – typ popisky (docs/navrh-editor-popisek.md 5.5, P3): jiný typ jen u vybraných kusů,
// odkaz do editoru a odkazová čára. Co popiska obsahuje a jak vypadá, je jen v typu; zapíná ji styl pohledu.
// Dveře mají místa dvě (v ose dveří, před dveřmi), každé má svůj typ.
import {
  defaultLabelType,
  labelTypeFor,
  openingLabelShown,
  openingSpots,
  type Opening,
  type OpeningSpot,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { LabelTypeField } from './LabelTypeField.tsx';

const SPOT_LABEL: Readonly<Record<OpeningSpot, string>> = {
  'window.tag': 'Popiska',
  'door.label': 'Popiska v ose dveří',
  'door.tag': 'Popiska před dveřmi',
};
const PLACE = { 'window.tag': undefined, 'door.label': 'axis', 'door.tag': 'tag' } as const;

interface Props {
  s: Session;
  ops: readonly Opening[];
}

function SpotType({ s, ops, spot }: Props & { spot: OpeningSpot }) {
  const { display } = s.model;
  const first = ops[0] as Opening;
  const elementIds = ops.map((o) => o.id);
  return (
    <LabelTypeField
      s={s}
      label={SPOT_LABEL[spot]}
      types={ops.map((o) => labelTypeFor(display, spot, o.fill?.labelTypes?.[spot]).type)}
      usual={defaultLabelType(display, spot)}
      hidden={!openingLabelShown(s.model, first, spot)}
      target={{ elementIds, ...(PLACE[spot] && { place: PLACE[spot] }) }}
      pieceId={first.id}
      testid={(part) => `opening-label-${part}${part ? '-' : ''}${spot}`}
    />
  );
}

const leaderOf = (o: Opening) =>
  o.fill?.tagLeader === undefined ? 'type' : o.fill.tagLeader ? 'auto' : 'off';

/** Odkazová čára kolečka jen u těchto kusů. */
function LeaderSelect({ s, ops, spot }: Props & { spot: OpeningSpot }) {
  const first = ops[0] as Opening;
  const { show } = labelTypeFor(s.model.display, spot, first.fill?.labelTypes?.[spot]).type.leader;
  const same = ops.every((o) => leaderOf(o) === leaderOf(first));
  return (
    <label>
      Odkazová čára
      <select
        data-testid="opening-label-leader"
        value={same ? leaderOf(first) : ''}
        onChange={(e) => {
          const v = e.currentTarget.value;
          s.run('label.setLeader', {
            elementIds: ops.map((o) => o.id),
            leader: v === 'type' ? null : v,
          });
        }}
      >
        {!same && (
          <option value="" disabled>
            různé
          </option>
        )}
        <option value="type">Podle typu ({show === 'auto' ? 'automaticky' : 'nikdy'})</option>
        <option value="auto">Automaticky</option>
        <option value="off">Nikdy</option>
      </select>
    </label>
  );
}

export function OpeningLabelFields({ s, ops }: Props) {
  const spots = openingSpots(s.model, ops[0] as Opening);
  const tag = spots.find((x) => x !== 'door.label');
  return (
    <>
      {spots.map((spot) => (
        <SpotType key={spot} s={s} ops={ops} spot={spot} />
      ))}
      {tag && openingLabelShown(s.model, ops[0] as Opening, tag) && (
        <LeaderSelect s={s} ops={ops} spot={tag} />
      )}
    </>
  );
}
