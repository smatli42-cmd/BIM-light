// Štětec v panelu výběru okna výkresu obkladu (VO2; dřív dole v liště): typy úprav stěn – klik zapne nástroj
// Štětec s tímto typem (klik do pásu / dílu ho přiřadí), tažení typu na pás zóny ho přiřadí rovnou
// (stejný příkaz covering.setZone / setPart jako štětec a AI). Znovu klik na zapnutý typ = Výběr.
import { kindsFor, type Id, type Model } from '@bim-light/core';
import { setTool } from '../../session/elevation-tools.ts';
import type { Session } from '../../session/session.ts';
import { NO_TYPE, TYPE_MIME } from './ZonePalette.tsx';

const WALL_KINDS = kindsFor('wall');

function Chip(p: { s: Session; id: Id | null; name: string; color?: string | undefined }) {
  const { s, id } = p;
  const e = s.elevationEdit;
  const on = e.brush === id;
  const toggle = () => {
    setTool(e, 'select');
    if (!on) setTool(e, 'brush', id);
    s.changed();
  };
  return (
    <button
      class={on ? 'zone-chip on' : 'zone-chip'}
      draggable
      data-testid={`elevation-brush-${id ?? 'none'}`}
      title={`${p.name}: klik = štětec (klikejte do pásů a dílů, Esc = Výběr), nebo přetáhněte na pás zóny`}
      onClick={toggle}
      onDragStart={(ev) => ev.dataTransfer?.setData(TYPE_MIME, id ?? NO_TYPE)}
    >
      {p.color && <span class="zone-swatch" style={{ background: p.color }} />}
      {p.name}
    </button>
  );
}

/** Typy úprav pro štětec (stěny), v pořadí palety. */
export const wallBrushTypes = (m: Model) =>
  Object.values(m.coveringTypes).filter((t) => WALL_KINDS.includes(t.kind));

export function BrushPalette({ s }: { s: Session }) {
  const types = wallBrushTypes(s.model);
  const color = (id: Id | null) => (id ? s.model.materials[id]?.color : undefined);
  return (
    <div class="elev-brushes" data-testid="elevation-zone-palette">
      <Chip s={s} id={null} name="bez úpravy" />
      {types.map((t) => (
        <Chip key={t.id} s={s} id={t.id} name={t.name} color={color(t.materialId)} />
      ))}
    </div>
  );
}
