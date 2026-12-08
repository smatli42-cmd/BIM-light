// Lišta úprav povrchů v okně výkresu obkladu (návrh pohled-steny-edit): rozsah úprav (celá místnost / stěna,
// rozhodnutí uživatele 2026-12-07), přichycení výšky hranice a paleta typů úprav stěn – klik zapne štětec,
// tažení typu na pás zóny ho přiřadí (stejný příkaz covering.setZone jako štětec a AI); nástroje Dělit a Plocha.
import { kindsFor, type Id } from '@bim-light/core';
import { saveElevationEdit } from '../../session/elevation-edit.ts';
import type { Session } from '../../session/session.ts';
import { Icon } from '../icons/Icon.tsx';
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
    else {
      s.elevationEdit.brush = id;
      delete s.elevationEdit.pickOrigin;
    }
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

const DIRS = { v: 'Svisle', h: 'Vodorovně' } as const;

/**
 * Nástroje dělení ploch (návrh dělení ploch 3.3): Dělit (klávesa X, mezerník = směr čáry) a Plocha
 * (obdélník); typ nové plochy ze štětce.
 */
function DrawButtons({ s }: { s: Session }) {
  const e = s.elevationEdit;
  const toggle = (mode: 'divide' | 'rect') => {
    if (e.draw === mode) delete e.draw;
    else {
      e.draw = mode;
      delete e.pickOrigin;
    }
    s.changed();
  };
  const dir = e.divideDir ?? 'v';
  return (
    <>
      <button
        class={e.draw === 'divide' ? 'zone-origin on' : 'zone-origin'}
        data-testid="elevation-draw-divide"
        title="Dělit (X): klik do dílu nebo pásu zóny = čára přes díl pod kurzorem; Shift = přes celou plochu; mezerník = svisle / vodorovně; Esc konec"
        onClick={() => toggle('divide')}
      >
        <Icon name="split" size={16} />
        Dělit
      </button>
      {e.draw === 'divide' && (
        <button
          class="zone-origin"
          data-testid="elevation-divide-dir"
          title="Směr čáry nástroje Dělit (mezerník)"
          onClick={() => ((e.divideDir = dir === 'v' ? 'h' : 'v'), s.changed())}
        >
          {DIRS[dir]}
        </button>
      )}
      <button
        class={e.draw === 'rect' ? 'zone-origin on' : 'zone-origin'}
        data-testid="elevation-draw-rect"
        title="Plocha na stěně: táhni obdélník (čtverec uprostřed stěny, kout sprchy); vlastní typ a spárořez; typ ze štětce, Esc konec"
        onClick={() => toggle('rect')}
      >
        Plocha
      </button>
    </>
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
  const types = Object.values(s.model.coveringTypes).filter((t) => WALL_KINDS.includes(t.kind));
  const color = (id: Id | null) => (id ? s.model.materials[id]?.color : undefined);
  // Štětec a výběr bodu počátku se vzájemně vypínají (jinak by klik zachytil počátek a štětec nemaloval).
  // Kreslení plochy bere typ ze štětce (zůstává), výběr bodu počátku a kreslení se vylučují.
  const pick = () => {
    delete e.brush;
    delete e.draw;
    set({ pickOrigin: !e.pickOrigin });
  };
  return (
    <div class="zone-palette" data-testid="elevation-zone-palette">
      <PickOrigin on={!!e.pickOrigin} toggle={pick} />
      <DrawButtons s={s} />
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
      <Chip s={s} id={null} name="bez úpravy" />
      {types.map((t) => (
        <Chip key={t.id} s={s} id={t.id} name={t.name} color={color(t.materialId)} />
      ))}
    </div>
  );
}
