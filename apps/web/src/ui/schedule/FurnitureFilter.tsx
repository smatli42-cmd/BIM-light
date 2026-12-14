// Filtr výpisu nábytku (I1c, STAV-interier I1c 5): podlaží a místnost – místnost se kusu zjistí z polohy
// (jádro, furniture/facts.ts). Jedna volba = jeden příkaz schedule.update (filtr storeyIds, roomIds).
import type { ScheduleDef } from '@bim-light/core';
import type { Session } from '../../session/session.ts';

type Update = (p: Record<string, unknown>) => void;

export function FurnitureFilter({ s, def, update }: { s: Session; def: ScheduleDef; update: Update }) {
  const storeyId = def.filter.storeyIds[0] ?? '';
  const roomId = def.filter.roomIds?.[0] ?? '';
  const rooms = Object.values(s.model.rooms).filter(
    (r) => r.variant.kind === 'main' && (!storeyId || r.storeyId === storeyId),
  );
  return (
    <fieldset data-testid="schedule-furniture-filter">
      <legend>Filtr</legend>
      <label>
        Podlaží
        <select
          data-testid="schedule-filter-storey"
          value={storeyId}
          onChange={(e) => {
            const v = e.currentTarget.value;
            update({ filter: { storeyIds: v ? [v] : [], roomIds: [] } });
          }}
        >
          <option value="">všechna</option>
          {Object.values(s.model.storeys).map((st) => (
            <option key={st.id} value={st.id}>
              {st.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Místnost
        <select
          data-testid="schedule-filter-room"
          value={roomId}
          onChange={(e) => {
            const v = e.currentTarget.value;
            update({ filter: { roomIds: v ? [v] : [] } });
          }}
        >
          <option value="">všechny</option>
          {rooms.map((r) => (
            <option key={r.id} value={r.id}>
              {[r.number, r.name].filter((x) => x).join(' ') || r.id}
            </option>
          ))}
        </select>
      </label>
    </fieldset>
  );
}
