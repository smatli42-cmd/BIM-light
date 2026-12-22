// Info box okna / dveří – typ popisky (docs/navrh-editor-popisek.md 5.5, P3): jiný typ jen u vybraných kusů,
// odkaz do editoru a odkazová čára. Co popiska obsahuje a jak vypadá, je jen v typu; zapíná ji styl pohledu.
// Dveře mají místa dvě (v ose dveří, před dveřmi), každé má svůj typ.
import {
  defaultLabelType,
  labelTypeFor,
  labelTypeUsage,
  openingLabelShown,
  openingSpots,
  type LabelType,
  type Opening,
  type OpeningSpot,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Button } from '../kit/Button.tsx';
import { MenuItem, MenuSep } from '../kit/Menu.tsx';
import { editLabelType, openLabelType, setLabelUi } from '../label-editor/state.ts';
import { sizeMm, usedCount } from '../label-editor/texts.ts';
import { TypePick } from '../label-editor/TypePick.tsx';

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
  const typeOf = (o: Opening): LabelType => labelTypeFor(display, spot, o.fill?.labelTypes?.[spot]).type;
  const type = typeOf(first);
  const same = ops.every((o) => typeOf(o).id === type.id);
  const def = defaultLabelType(display, spot);
  const used = usedCount(labelTypeUsage(s.model, type.id));
  const elementIds = ops.map((o) => o.id);
  const place = PLACE[spot] ? { place: PLACE[spot] } : {};
  const shown = openingLabelShown(s.model, first, spot);
  const usual = type.id === def.id ? 'výchozí · ' : '';
  return (
    <div class="le-spot" data-testid={`opening-label-${spot}`}>
      <span>{SPOT_LABEL[spot]}</span>
      <TypePick
        s={s}
        value={type}
        {...(!same && { title: 'Různé typy' })}
        sub={`${usual}${shown ? sizeMm(type) : 'teď skrytá'}`}
        head={SPOT_LABEL[spot]}
        note={(t) => (t.id === def.id ? 'výchozí' : '')}
        testid={`opening-label-pick-${spot}`}
        on={(t) => s.run('label.setType', { elementIds, ...place, typeId: t.id === def.id ? null : t.id })}
      >
        {(close) => (
          <>
            <MenuSep />
            <MenuItem
              icon="copy"
              label="Nový typ z tohoto…"
              testid={`opening-label-copy-${spot}`}
              onClick={() => {
                close();
                const r = s.run('labelType.duplicate', { typeId: type.id, elementIds, ...place });
                setLabelUi(s, { pieceId: first.id, offset: null });
                if (r.ok) openLabelType(s, r.created[0], true);
              }}
            />
            <MenuSep />
            <p class="le-menu-foot">
              Jiný typ dostane jen {ops.length === 1 ? 'tenhle kus' : 'výběr'}. Úprava typu změní{' '}
              {used === 1 ? 'jen tuhle popisku' : `všechny jeho popisky (${used})`}.
            </p>
          </>
        )}
      </TypePick>
      <Button
        kind="link"
        testid={`opening-label-edit-${spot}`}
        onClick={() => editLabelType(s, type, first.id)}
      >
        Upravit typ popisky…
      </Button>
    </div>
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
