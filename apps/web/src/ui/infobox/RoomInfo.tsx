// Info box místnosti (prvky stavby 9; podle principu Arditu, koncepce rozhraní 2 D): nástroj Místnost =
// stav nových místností a nápověda; vybraná místnost = číslo a název (úprava Enterem), plocha podle
// ČSN 73 4301, obvod, výška a objem jen ke čtení (počítají se ze stěn), kontrola, započítané výklenky;
// povrchy (CoveringSection), zadávané údaje (RoomFields) a obsah razítka stylu (RoomStamp).
import {
  areaText,
  hasMoreHeights,
  clearHeightRange,
  prevailingHeight,
  roomHeights,
  roomInfo,
  type Room,
  type RoomGeometry,
} from '@bim-light/core';
import { showCeiling } from '../../session/ceiling-state.ts';
import { openRoomNumbers } from '../../session/room-numbers.ts';
import type { Session } from '../../session/session.ts';
import { NumberInput } from '../NumberInput.tsx';
import { NewStatusField } from './NewStatus.tsx';
import { CoveringSection } from './CoveringSection.tsx';
import { RoomFields, TextField } from './RoomFields.tsx';
import { OwnLookNote } from './OwnLook.tsx';
import { RoomStampSection } from './RoomStamp.tsx';
import { RoomLeaderFields } from './RoomLeaderFields.tsx';
import { Section } from './Section.tsx';
import { StatusSelect } from './StatusSelect.tsx';
import { oneStep } from '../../session/history.ts';
import { RoomFixtures } from '../fixtures/RoomFixtures.tsx';
import { RoomFurnitureLabels } from '../furniture/FurnitureLabels.tsx';

const dec = (v: number, d: number) => v.toFixed(d).replace('.', ',');
const STATE: Record<string, string> = {
  'not-enclosed': 'Místnost není uzavřená – doplňte stěnu nebo ji smažte.',
  'in-wall': 'Bod místnosti leží ve stěně.',
  redundant: 'Nadbytečná – ve stejném prostoru je už jiná místnost.',
  invalid: 'Místnost má v souboru vadné údaje a nejde spočítat – smažte ji a založte znovu.',
};

function Row({ label, value, testid }: { label: string; value: string; testid?: string }) {
  return (
    <div class="ib-row">
      <span class="muted">{label}</span>
      <strong data-testid={testid}>{value}</strong>
    </div>
  );
}

/** Nástroj Místnost: stav nových místností (fáze). */
export function NewRoomInfo({ s }: { s: Session }) {
  return (
    <Section
      title="Místnost"
      info="Klik dovnitř prostoru mezi stěnami vloží místnost. Obrys se počítá z vnitřních líců stěn včetně omítek a přepočítá se při každé změně stěn."
    >
      <NewStatusField s={s} />
    </Section>
  );
}

/** Nástroj Místnost: stav nových místností a obsah razítka stylu. */
export function NewRoomPanel({ s }: { s: Session }) {
  return (
    <>
      <NewRoomInfo s={s} />
      <RoomStampSection s={s} />
    </>
  );
}

/** Podkroví (ČSN 73 4301): půdorys, nezapočtená část pod 1,30 m, kontrola 2,30 m nad polovinou plochy. */
function AtticRows({ s, g }: { s: Session; g: RoomGeometry }) {
  if (!g.attic) return null;
  return (
    <>
      <Row label="Půdorys celkem" value={areaText(g.floorArea)} testid="room-floor-area" />
      <Row
        label={`Pod ${dec(g.attic.limit / 1000, 2)} m (nezapočteno)`}
        value={areaText(g.attic.lowArea)}
        testid="room-low-area"
      />
      <Row
        label="Sv. v. ≥ 2,30 m"
        value={`${Math.round(g.attic.highShare * 100)} % plochy`}
        testid="room-high-share"
      />
      <label title="Platí pro celý projekt. ČSN 73 4301: 1300 mm, daňové a katastrální předpisy 1200 mm.">
        Nezapočítávat pod výškou (mm, celý projekt)
        <NumberInput
          testid="room-attic-limit"
          value={g.attic.limit}
          onSet={(atticLimit) => s.run('project.setRoomAreaRules', { atticLimit })}
        />
      </label>
      {g.attic.lowHeadroom && (
        <p class="bad" data-testid="room-low-headroom">
          Světlá výška ≥ 2,30 m je nad méně než polovinou plochy (ČSN 73 4301).
        </p>
      )}
    </>
  );
}

/** Světlá výška pod podhledem nebo pod více stropy (rozsah a převažující výška) a odkazy na podhledy (P2). */
function CeilingRows({ s, r }: { s: Session; r: Room }) {
  const h = roomHeights(s.model, r);
  const ids = h.zones.flatMap((z) => z.ceilingId ?? []);
  const more = hasMoreHeights(h);
  if (!ids.length && !more) return null;
  const main = prevailingHeight(h);
  return (
    <>
      <Row
        label={ids.length ? 'Světlá výška pod podhledem' : 'Světlá výška'}
        value={`${clearHeightRange(h)} mm`}
        testid="room-clear-height"
      />
      {more && (
        <Row
          label="Převažující výška"
          value={`${main.height.toLocaleString('cs-CZ')} mm (${Math.round(main.share * 100)} % plochy)`}
          testid="room-main-height"
        />
      )}
      {ids.map((id, i) => (
        <button key={id} data-testid="room-ceiling" onClick={() => showCeiling(s, id)}>
          {ids.length > 1 ? `Upravit podhled ${i + 1}…` : 'Upravit podhled…'}
        </button>
      ))}
    </>
  );
}

function OneRoom({ s, r }: { s: Session; r: Room }) {
  const g = roomInfo(s.model, r);
  const set = (p: Record<string, unknown>) => s.run('room.update', { roomId: r.id, ...p });
  const top = r.top.kind === 'height' ? r.top.value : Math.round(g.structureHeight);
  // Ostatní pole počítají z obrysu a výšek, které vadná místnost nemá (K6-3).
  if (g.state === 'invalid')
    return (
      <>
        <TextField label="Číslo" testid="room-number" value={r.number} onSet={(v) => set({ number: v })} />
        <p class="bad" data-testid="room-warning">
          {STATE[g.state]}
        </p>
      </>
    );
  return (
    <>
      <RoomFixtures s={s} r={r} />
      <OwnLookNote s={s} ids={[r.id]} />
      <TextField label="Číslo" testid="room-number" value={r.number} onSet={(v) => set({ number: v })} />
      <button
        data-testid="room-renumber"
        title="Čísla všech místností tohoto podlaží v řadě po řádcích zleva shora"
        onClick={() => openRoomNumbers(s, r.storeyId)}
      >
        Přečíslovat…
      </button>
      <TextField label="Název" testid="room-name" value={r.name} onSet={(v) => set({ name: v })} />
      {STATE[g.state] && (
        <p class="bad" data-testid="room-warning">
          {STATE[g.state]}
        </p>
      )}
      <Section
        title="Plocha (ČSN 73 4301)"
        info="Jen ke čtení: počítá se z líců stěn, bez sloupů a komínů, s výklenky od 0,30 m."
      >
        <Row label="Plocha" value={areaText(g.area)} testid="room-area" />
        <Row label="Obvod" value={`${dec(g.perimeter / 1000, 2)} m`} />
        <Row label="Objem" value={`${dec(g.volume / 1e9, 2)} m³`} />
        {g.niches.length > 0 && <Row label="Započítané výklenky" value={String(g.niches.length)} />}
        <AtticRows s={s} g={g} />
      </Section>
      <label>
        Výška místnosti (mm)
        <NumberInput
          testid="room-height"
          value={top}
          onSet={(v) => set({ top: { kind: 'height', value: v } })}
        />
      </label>
      <CeilingRows s={s} r={r} />
      {r.stampAt && (
        <button data-testid="room-stamp-reset" onClick={() => set({ stampAt: null })}>
          Razítko zpět do místnosti
        </button>
      )}
      <RoomFurnitureLabels s={s} roomId={r.id} storeyId={r.storeyId} />
      <RoomLeaderFields s={s} r={r} />
      <CoveringSection s={s} r={r} />
      <RoomFields s={s} r={r} />
    </>
  );
}

/** Stav (fáze): místnost, která přestavbou zanikne, je „bourání“ a v novém stavu se nekreslí. */
function RoomStatus({ s, rooms }: { s: Session; rooms: readonly Room[] }) {
  const first = rooms[0]?.status;
  const pick = (status: string) =>
    oneStep(s, 'Stav místností', () => {
      for (const r of rooms) s.run('room.update', { roomId: r.id, status });
    });
  const same = rooms.every((r) => r.status === first);
  return <StatusSelect testid="room-status" value={same ? first : undefined} onPick={pick} />;
}

/** Vybrané místnosti: jedna = úpravy, víc = počet a součet ploch. */
export function SelectedRoomsInfo({ s }: { s: Session }) {
  const rooms = s.selection.rooms.map((id) => s.model.rooms[id]).filter((r): r is Room => !!r);
  if (!rooms.length) return null;
  const total = rooms.reduce((a, r) => a + roomInfo(s.model, r).area, 0);
  const one = rooms.length === 1 ? rooms[0] : undefined;
  return (
    <section data-testid="sel-rooms">
      <h2>{one ? 'Místnost' : `Vybrané místnosti (${rooms.length})`}</h2>
      {one ? <OneRoom key={one.id} s={s} r={one} /> : <Row label="Plocha celkem" value={areaText(total)} />}
      <RoomStatus s={s} rooms={rooms} />
      <button
        data-testid="room-delete"
        onClick={() => s.run('room.delete', { roomIds: rooms.map((r) => r.id) })}
      >
        Smazat <kbd>Del</kbd>
      </button>
      <RoomStampSection s={s} />
    </section>
  );
}
