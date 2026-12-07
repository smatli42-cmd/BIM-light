// Lišta úprav povrchů v okně výkresu obkladu (návrh pohled-steny-edit): rozsah úprav (celá místnost / stěna,
// rozhodnutí uživatele 2026-12-07), přichycení výšky hranice a paleta typů úprav stěn – klik zapne štětec,
// tažení typu na pás zóny ho přiřadí (stejný příkaz covering.setZone jako štětec a AI).
import { kindsFor, type Id } from '@bim-light/core';
import { saveElevationEdit } from '../../session/elevation-edit.ts';
import type { Session } from '../../session/session.ts';
import '../../styles/elevation-zones.css';

/** Typ přetahovaných dat (id typu úpravy, `NO_TYPE` = bez úpravy). */
export const TYPE_MIME = 'application/x-bim-covering-type';
export const NO_TYPE = '-';

const WALL_KINDS = kindsFor('wall');

function Chip(p: { s: Session; id: Id | null; name: string; color?: string | undefined }) {
  const { s, id } = p;
  const on = s.elevationEdit.brush === id;
  const toggle = () => {
    if (on) delete s.elevationEdit.brush;
    else s.elevationEdit.brush = id;
    s.changed();
  };
  return (
    <button
      class={on ? 'zone-chip on' : 'zone-chip'}
      draggable
      data-testid={`elevation-brush-${id ?? 'none'}`}
      title={`${p.name}: klik = štětec (klikejte do pásů, Esc konec), nebo přetáhněte na pás zóny`}
      onClick={toggle}
      onDragStart={(e) => e.dataTransfer?.setData(TYPE_MIME, id ?? NO_TYPE)}
    >
      {p.color && <span class="zone-swatch" style={{ background: p.color }} />}
      {p.name}
    </button>
  );
}

/** Tlačítko „Posunout počátek“: další klik do výkresu = nový počátek spárořezu (B, připomínky 2026-12-07). */
function PickOrigin(p: { on: boolean; toggle: () => void }) {
  return (
    <button
      class={p.on ? 'zone-origin on' : 'zone-origin'}
      data-testid="elevation-pick-origin"
      title="Posunout počátek spárořezu: klikni na bod stěny, kde má kladení začínat (roh, střed, osa okna, hrana zóny); Esc konec"
      onClick={p.toggle}
    >
      Posunout počátek
    </button>
  );
}

export function ZonePalette({ s }: { s: Session }) {
  const e = s.elevationEdit;
  const set = (patch: Partial<typeof e>) => {
    Object.assign(e, patch);
    saveElevationEdit(e);
    s.changed();
  };
  const types = Object.values(s.model.coveringTypes).filter((t) => WALL_KINDS.includes(t.kind));
  const color = (id: Id | null) => (id ? s.model.materials[id]?.color : undefined);
  return (
    <div class="zone-palette" data-testid="elevation-zone-palette">
      <PickOrigin on={!!e.pickOrigin} toggle={() => set({ pickOrigin: !e.pickOrigin })} />
      <span class="muted">Úpravy:</span>
      <span class="zone-scope" title="Čí zóny klik a tažení mění; Ctrl obrátí jednou">
        <button
          class={e.scope === 'room' ? 'on' : ''}
          data-testid="elevation-scope-room"
          onClick={() => set({ scope: 'room' })}
        >
          Místnost
        </button>
        <button
          class={e.scope === 'wall' ? 'on' : ''}
          data-testid="elevation-scope-wall"
          onClick={() => set({ scope: 'wall' })}
        >
          Stěna
        </button>
      </span>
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
      <Chip s={s} id={null} name="bez úpravy" />
      {types.map((t) => (
        <Chip key={t.id} s={s} id={t.id} name={t.name} color={color(t.materialId)} />
      ))}
    </div>
  );
}
