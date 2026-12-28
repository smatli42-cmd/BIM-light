// Výkres jedné stěny, jejíž stěna zmizela (fronta-nalezu R1207-5): pohled zůstává (jako Revit), lišta nad
// kresbou nabídne přesměrovat ho na jinou stěnu místnosti, na celou místnost, nebo ho smazat. Jen příkazy
// roomElevation.update / roomElevation.delete (základy 6, 15).
import { elevationPanels, faceMissing, viewsOnly, type RoomElevation } from '@bim-light/core';
import type { Session } from '../../session/session.ts';

export function FaceMissingBar({ s, e }: { s: Session; e: RoomElevation }) {
  if (!faceMissing(s.model, e)) return null;
  const room = s.model.rooms[e.roomId];
  const walls = room ? viewsOnly(elevationPanels(s.model, room, null, e.scale)).filter((p) => p.wallId) : [];
  const upd = (patch: Record<string, unknown>) =>
    s.run('roomElevation.update', { roomElevationId: e.id, ...patch });
  return (
    <div class="face-missing" data-testid="elevation-face-missing">
      <span>Stěna tohoto výkresu už místnost neohraničuje (smazaná nebo nakreslená znovu).</span>
      <select
        data-testid="elevation-redirect"
        value=""
        onChange={(ev) => {
          const p = walls[Number(ev.currentTarget.value)];
          if (p) upd({ wallId: p.wallId, side: p.side });
        }}
      >
        <option value="">Přesměrovat na stěnu…</option>
        {walls.map((p, i) => (
          <option key={`${p.wallId}:${p.side}`} value={i}>
            Stěna {p.mark}
          </option>
        ))}
      </select>
      <button data-testid="elevation-whole-room" onClick={() => upd({ wallId: null })}>
        Celá místnost
      </button>
      <button
        data-testid="elevation-delete"
        onClick={() => s.run('roomElevation.delete', { roomElevationId: e.id })}
      >
        Smazat výkres
      </button>
    </div>
  );
}
