// Dolní lišta okna výkresu obkladu (návrh pohled-steny-edit; po VO1 / VO2 jen nastavení úprav): rozsah úprav
// (celá místnost / stěna, rozhodnutí uživatele 2026-12-07) a přichycení výšky hranice. Nástroje jsou v panelu
// nástrojů vlevo (`ElevationTools`), štětec v panelu výběru (`BrushPalette`).
import { saveElevationEdit } from '../../session/elevation-edit.ts';
import type { Session } from '../../session/session.ts';
import '../../styles/elevation-zones.css';

/** Typ přetahovaných dat (id typu úpravy, `NO_TYPE` = bez úpravy). */
export const TYPE_MIME = 'application/x-bim-covering-type';
export const NO_TYPE = '-';

/** Přepínač rozsahu úprav: celá místnost / jen stěna (Ctrl obrátí jednou). */
function Scope({ scope, set }: { scope: 'room' | 'wall'; set: (scope: 'room' | 'wall') => void }) {
  return (
    <span class="zone-scope" title="Čí zóny klik a tažení mění; Ctrl obrátí jednou">
      <button
        class={scope === 'room' ? 'on' : ''}
        data-testid="elevation-scope-room"
        onClick={() => set('room')}
      >
        Místnost
      </button>
      <button
        class={scope === 'wall' ? 'on' : ''}
        data-testid="elevation-scope-wall"
        onClick={() => set('wall')}
      >
        Stěna
      </button>
    </span>
  );
}

export function ZonePalette({ s }: { s: Session }) {
  const e = s.elevationEdit;
  const set = (patch: Partial<typeof e>) => {
    Object.assign(e, patch);
    saveElevationEdit(e);
    s.changed();
  };
  return (
    <div class="zone-palette" data-testid="elevation-edit-bar">
      <span class="muted">Úpravy:</span>
      <Scope scope={e.scope} set={(scope) => set({ scope })} />
      <label
        class="check"
        title="Hranice zóny se přichytí k celým řadám, otvorům a výškám jiných stěn (Alt = volně)"
      >
        <input
          type="checkbox"
          data-testid="elevation-snap"
          checked={e.snap}
          onChange={(ev) => set({ snap: ev.currentTarget.checked })}
        />
        Přichytit
      </label>
    </div>
  );
}
