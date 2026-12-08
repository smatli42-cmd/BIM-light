// Info box místnosti – spárořez (prvky stavby 9): počty dlaždic po typech (celé, řezané, celkem), upozornění
// na úzké řezy, spáry přes roh (covering.setTileWrap) a posun počátku spárořezu číslem (podlaha; vybraná
// stěna v panelu výběru okna výkresu obkladu – `FaceOrigin`) nebo tlačítkem Posunout počátek (klik na bod v půdorysu / ve výkresu obkladu). Tažení počátku
// dlažby je v půdorysu (křížek ve vybrané místnosti). Vše příkazem covering.setOrigin; počítá jádro.
import {
  narrowLimit,
  roomTiling,
  splitPartKey,
  tileCounts,
  type Room,
  type SurfaceTiling,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { openRoomElevation } from '../../session/section-windows.ts';
import { NumberInput } from '../NumberInput.tsx';

const r0 = (v: number) => Math.round(v);
const SIDE_NAME: Record<string, string> = { floor: 'Podlaha', ceiling: 'Strop' };
const FROM: Record<string, string> = { corner: 'od rohu', center: 'od středu', axis: 'od středu' };

/**
 * „Posunout počátek“ (krok B 2026-12-07): dlažba = nástroj v půdorysu (klik na bod), stěna = výkres obkladu
 * místnosti s klikem na bod. Bez výkresu obkladu stěny zůstane posun číslem.
 */
function pickOrigin(s: Session, r: Room, key: string) {
  if (!key.includes(':')) return s.setTool('tileOrigin');
  const e = Object.values(s.model.roomElevations).find(
    (x) => x.roomId === r.id && (x.face === null || x.face === key),
  );
  if (!e) return;
  openRoomElevation(s, e.id);
  s.elevationEdit.pickOrigin = true;
  s.changed();
}

/** Klíč části líce / plochy (rozhodnutí uživatele 2026-12-07 / 2): `wallId:strana#plocha/část`. */
function parseKey(key: string) {
  const { base, part } = splitPartKey(key);
  const [face = base, region] = base.split('#');
  const [wallId, side] = face.includes(':') ? face.split(':') : [];
  return { face, region, part, wallId, side };
}

/** Posun počátku jedné plochy (X po ploše, Y nahoru / v půdorysu). */
function OriginRow({ s, r, t }: { s: Session; r: Room; t: SurfaceTiling }) {
  const key = t.originKey;
  if (!key) return null;
  const { face, region, part, wallId, side } = parseKey(key);
  const place = wallId ? 'wall' : key;
  const set = (x: number, y: number) =>
    s.run('covering.setOrigin', {
      roomId: r.id,
      place,
      ...(wallId && { wallId, side }),
      ...(region && { region }),
      ...(part && { part }),
      offset: { x, y },
    });
  const id = wallId ? 'wall' : key;
  const canPick =
    !wallId ||
    Object.values(s.model.roomElevations).some((x) => x.roomId === r.id && (x.face ?? face) === face);
  return (
    <div class="ib-row" data-testid={`tiles-origin-${id}`}>
      <span class="muted">
        {SIDE_NAME[key] ?? (region ? 'Vybraná plocha' : 'Vybraná stěna')} – posun počátku {FROM[t.tile.align]}
      </span>
      {canPick && (
        <button
          data-testid={`tiles-origin-${id}-pick`}
          title="Klikni na bod (roh, střed stěny, osa okna…), kde má spárořez začínat"
          onClick={() => pickOrigin(s, r, face)}
        >
          Posunout počátek
        </button>
      )}
      <span>
        X{' '}
        <NumberInput
          testid={`tiles-origin-${id}-x`}
          value={r0(t.offset.x)}
          onSet={(v) => set(v, t.offset.y)}
        />
        Y{' '}
        <NumberInput
          testid={`tiles-origin-${id}-y`}
          value={r0(t.offset.y)}
          onSet={(v) => set(t.offset.x, v)}
        />
      </span>
    </div>
  );
}

/** Upozornění na úzké řezy (rozměry pod mezí). */
function Narrow({ list }: { list: readonly SurfaceTiling[] }) {
  const cuts = list.flatMap((t) =>
    t.layout.pieces
      .filter((p) => p.narrow)
      .map((p) => {
        const w = p.width < narrowLimit(t.tile.width) && p.width < t.tile.width - 0.5;
        return `${t.type.name}: ${r0(w ? p.width : p.height)} mm`;
      }),
  );
  if (!cuts.length) return null;
  const shown = [...new Set(cuts)].slice(0, 4).join(', ');
  return (
    <p class="warn" data-testid="tiles-narrow">
      Úzké řezy ({cuts.length}): {shown}. Posuňte počátek spárořezu.
    </p>
  );
}

/** Spárořez vybraného líce: část vybrané plochy přes zóny, jinak vybrané zóny, jinak první část líce. */
function faceTiling(
  list: readonly SurfaceTiling[],
  f: { wallId: string; side: string; zone?: number; region?: string },
): SurfaceTiling | undefined {
  const mine = list.filter(
    (t) => t.surface.place === 'wall' && t.surface.wallId === f.wallId && t.surface.side === f.side,
  );
  if (f.region) return mine.find((t) => t.surface.region === f.region);
  const zones = mine.filter((t) => !t.surface.region);
  return (f.zone !== undefined && zones.find((t) => t.surface.zone === f.zone)) || zones[0];
}

export function CoveringTiles({ s, r }: { s: Session; r: Room }) {
  const list = roomTiling(s.model, r);
  if (!list.length) return null;
  const floor = list.find((t) => t.originKey === 'floor');
  return (
    <div data-testid="covering-tiles">
      <span class="muted">Spárořez (celé + řezané = celkem dlaždic)</span>
      {tileCounts(list).map((c) => (
        <div class="ib-row" key={c.typeId} data-testid="tiles-count">
          <span class="muted">{s.model.coveringTypes[c.typeId]?.name}</span>
          <strong>
            {c.whole} + {c.cut} = {c.whole + c.cut} ks
          </strong>
        </div>
      ))}
      <Narrow list={list} />
      <label class="check" title="Spáry pokračují ze stěny na stěnu jako rozvinutý pás od nejdelší stěny">
        <input
          type="checkbox"
          data-testid="tiles-wrap"
          checked={!!r.coverings?.tileWrap}
          onChange={(e) => s.run('covering.setTileWrap', { roomId: r.id, wrap: e.currentTarget.checked })}
        />
        Navázat spáry přes roh
      </label>
      {floor && <OriginRow s={s} r={r} t={floor} />}
    </div>
  );
}

/**
 * Počátek spárořezu vybrané stěny / zóny / dílu (panel výběru okna výkresu obkladu, VO2). Se spárami přes
 * roh má stěna klíč hlavní stěny – posun pak táhne celý pás.
 */
export function FaceOrigin({ s, r }: { s: Session; r: Room }) {
  const f = s.selection.face;
  const face = f && f.roomId === r.id ? faceTiling(roomTiling(s.model, r), f) : undefined;
  return face ? <OriginRow s={s} r={r} t={face} /> : null;
}
