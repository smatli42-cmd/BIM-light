// Koupelna v panelu místnosti (maketa, scéna Hotový půdorys): kóty os předmětů, štítky, výkres koupelny, výpis a věta z kontroly. Jen u
// místnosti, kde nějaký předmět na stěně je; ostatní místnosti a program bez přepínače se nemění.
import {
  FIXTURE_LIST,
  fixtureDims,
  fixtureDimState,
  fixtureDrawingName,
  fixtureIssues,
  fixtureTagState,
  fixtureWalls,
  isFixtureList,
  roomFixtures,
  roomFronts,
  roomInfo,
  roomLabel,
  type Item,
  type Room,
} from '@bim-light/core';
import { useMemo } from 'preact/hooks';
import { flag } from '../../flags.ts';
import { fixtureLimits } from '../../session/fixture-limits.ts';
import { openRoomElevation, openSchedule } from '../../session/section-windows.ts';
import type { Session } from '../../session/session.ts';
import '../../styles/fixtures.css';

type P = { s: Session; r: Room };

const NOTE = {
  none: ['osy předmětů a baterií', '–'],
  some: ['doplnit osy nových předmětů', '+'],
  all: ['osy předmětů a baterií', '✓'],
} as const;

/** 1 předmět, 2–4 předměty, 5 a víc předmětů. */
const pieces = (n: number) => `${n} ${n === 1 ? 'předmět' : n > 1 && n < 5 ? 'předměty' : 'předmětů'}`;

function Dims({ s, r }: P) {
  const state = useMemo(() => fixtureDimState(s.model, r), [s.model, r]);
  const [note, sign] = NOTE[state];
  return (
    <button
      type="button"
      class="fx-line"
      data-testid="fixture-dims"
      aria-pressed={state === 'all'}
      title={state === 'all' ? 'Smaže kóty os v půdorysu' : 'Okótuje osy předmětů v půdorysu'}
      onClick={() =>
        s.run('fixture.dimension', {
          roomId: r.id,
          ...(state === 'all' ? { remove: true } : { viewId: s.viewId }),
        })
      }
    >
      <span>
        <b>Kóty</b>
        <small>{note}</small>
      </span>
      <i aria-hidden="true">{sign}</i>
    </button>
  );
}

/** „WC1, U1, SP1…“ podle předmětů místnosti. */
function marks(s: Session, items: readonly Item[]): string {
  const all = [...new Set(items.map((it) => s.model.itemTypes[it.typeId]?.mark ?? ''))].filter(Boolean);
  return `${all.slice(0, 3).join(', ')}${all.length > 3 ? '…' : ''}`;
}

function Tags({ s, r }: P) {
  const items = useMemo(() => roomFixtures(s.model, r), [s.model, r]);
  const state = useMemo(() => fixtureTagState(s.model, r), [s.model, r]);
  if (!items.length) return null;
  return (
    <button
      type="button"
      class="fx-line"
      data-testid="fixture-tags"
      aria-pressed={state === 'all'}
      title={state === 'all' ? 'Smaže štítky v půdorysu' : 'Dá předmětům v půdorysu štítek s označením'}
      onClick={() => s.run('fixture.tag', { roomId: r.id, ...(state === 'all' && { remove: true }) })}
    >
      <span>
        <b>Štítky</b>
        <small>{state === 'some' ? 'doplnit štítky nových předmětů' : marks(s, items)}</small>
      </span>
      <i aria-hidden="true">{NOTE[state][1]}</i>
    </button>
  );
}

/** Otevře výpis zařizovacích předmětů projektu, nebo ho založí. */
export function openFixtureList(s: Session) {
  const have = Object.values(s.model.schedules).find(isFixtureList);
  if (have) return openSchedule(s, have.id);
  const res = s.run('schedule.create', { ...FIXTURE_LIST });
  if (res.ok && res.created[0]) openSchedule(s, res.created[0]);
}

/** „5 předmětů a předstěna“. */
const withFronts = (n: number, fronts: number) =>
  `${pieces(n)}${fronts === 0 ? '' : fronts === 1 ? ' a předstěna' : ` a ${fronts} předstěny`}`;

/** Otevře výkres místnosti s předměty, nebo ho založí; dosavadní výkres obkladu nemění. */
export function openFixtureDrawing(s: Session, r: Room) {
  const have = Object.values(s.model.roomElevations).find(
    (e) => e.roomId === r.id && e.face === null && e.fixtures,
  );
  if (have) return openRoomElevation(s, have.id);
  const res = s.run('roomElevation.create', { roomId: r.id, fixtures: 'outlets' });
  const id = res.ok ? res.created[0] : undefined;
  if (id) openRoomElevation(s, id);
}

function Check({ s, r, ids }: P & { ids: ReadonlySet<string> }) {
  const limits = fixtureLimits();
  const issues = useMemo(
    () => fixtureIssues(s.model, r.storeyId, limits).filter((i) => ids.has(i.itemId)),
    [s.model, r, limits, ids],
  );
  if (!issues.length)
    return (
      <p class="fx-ok" data-testid="fixture-room-ok">
        ✓ Nic nestojí ve stěně ani ve dveřích.
      </p>
    );
  return (
    <div class="fx-warn" data-testid="fixture-room-issues">
      {issues.map((i) => (
        <p key={`${i.itemId}/${i.message}`}>{i.message}</p>
      ))}
    </div>
  );
}

function Drawing({ s, r, ids }: P & { ids: ReadonlySet<string> }) {
  return (
    <>
      <button
        type="button"
        class="btn btn-primary"
        data-testid="fixture-drawing"
        title="Pohledy na všechny stěny s předměty, vývody a kótami (1:25)"
        onClick={() => openFixtureDrawing(s, r)}
      >
        {fixtureDrawingName(s.model, r)}
      </button>
      <button
        type="button"
        class="btn"
        data-testid="fixture-list"
        title="Tabulka předmětů celého projektu se značkou, popisem a připojením; podoba Karty je legenda"
        onClick={() => openFixtureList(s)}
      >
        {FIXTURE_LIST.name}
      </button>
      <Check s={s} r={r} ids={ids} />
    </>
  );
}

function Shown({ s, r }: P) {
  const ids = useMemo(
    () => new Set(fixtureWalls(s.model, r).flatMap((w) => w.items.map((x) => x.it.id))),
    [s.model, r],
  );
  // Po smazání všech předmětů jde řádkem Kóty smazat zbylá celková délka.
  if (!ids.size && !fixtureDims(s.model, r.id).length) return null;
  const area = (roomInfo(s.model, r).area / 1e6).toFixed(2).replace('.', ',');
  return (
    <div class="fx-room" data-testid="fixture-room">
      <header>
        <b>{roomLabel(s.model, r.id)}</b>
        <small>{`${area} m² · ${withFronts(ids.size, roomFronts(s.model, r).length)}`}</small>
      </header>
      <Dims s={s} r={r} />
      <Tags s={s} r={r} />
      {ids.size > 0 && <Drawing s={s} r={r} ids={ids} />}
    </div>
  );
}

export const RoomFixtures = (p: P) => (flag('zarizovaci-predmety') ? <Shown {...p} /> : null);
