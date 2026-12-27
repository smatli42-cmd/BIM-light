// Info box místnosti – výkres obkladu (prvky stavby 9): tlačítko otevře rozvinutý pohled celé místnosti
// (už založený, jinak ho založí příkazem roomElevation.create), u vybraného líce stěny pohled jen na ni.
// „+ Nový výkres obkladu“ založí vždy další úplný výkres (VO4).
import { assemblyWall, type FurnitureAssembly, type Id, type Room } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { openRoomElevation } from '../../session/section-windows.ts';

/** Otevře pohled místnosti (face null = celá) – existující, nebo nově založený. */
export function openOrCreate(s: Session, r: Room, wall?: { wallId: Id; side: string }) {
  const face = wall ? `${wall.wallId}:${wall.side}` : null;
  const have = Object.values(s.model.roomElevations).find((e) => e.roomId === r.id && e.face === face);
  if (have) return openRoomElevation(s, have.id);
  const res = s.run('roomElevation.create', { roomId: r.id, ...wall });
  const id = res.ok ? res.created[0] : undefined;
  if (id) openRoomElevation(s, id);
}

/** Výkres obkladu stěny za kuchyňskou linkou; null = za sestavou není jedna stěna místnosti. */
export function wallDrawing(s: Session, a: FurnitureAssembly): (() => void) | null {
  const w = assemblyWall(s.model, a);
  const r = w && s.model.rooms[w.roomId];
  return r ? () => openOrCreate(s, r, w) : null;
}

/** Vždy nový úplný výkres místnosti (VO4): další samostatný výkres, název s „(2)“, „(3)“… */
export function createNew(s: Session, r: Room) {
  const res = s.run('roomElevation.create', { roomId: r.id });
  const id = res.ok ? res.created[0] : undefined;
  if (id) openRoomElevation(s, id);
}

export function CoveringDrawing({ s, r }: { s: Session; r: Room }) {
  const f = s.selection.face;
  const face = f && f.roomId === r.id ? { wallId: f.wallId, side: f.side } : undefined;
  return (
    <div class="ib-row" data-testid="covering-drawing">
      <button
        data-testid="room-elevation-open"
        title="Rozvinutý pohled všech stěn místnosti se spárořezem, kótami a legendou (1:25)"
        onClick={() => openOrCreate(s, r)}
      >
        Výkres obkladu
      </button>
      <button
        data-testid="room-elevation-new"
        title="Založí další samostatný úplný výkres obkladu této místnosti (pohledy v něm jde odebrat)"
        onClick={() => createNew(s, r)}
      >
        + Nový výkres obkladu
      </button>
      {face && (
        <button
          data-testid="room-elevation-wall"
          title="Pohled jen na vybranou stěnu"
          onClick={() => openOrCreate(s, r, face)}
        >
          Pohled na stěnu
        </button>
      )}
    </div>
  );
}
