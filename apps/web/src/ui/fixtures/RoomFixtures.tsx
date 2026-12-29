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
  hasDryerOnTop,
  layerState,
  otherDimStyles,
  roomFixtures,
  roomFronts,
  roomInfo,
  roomLabel,
  viewFixtureDims,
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

const inSets = (names: readonly string[]) =>
  names.length
    ? `jsou v ${names.length > 1 ? 'sadách' : 'sadě'} ${names.join(', ')}`
    : 'jsou ve skryté skupině';

/** Stav řádku Kóty v tomto půdorysu a co udělá klik. */
function dimsLine(s: Session, r: Room) {
  const { model: m, view } = s;
  const have = viewFixtureDims(m, r.id, view);
  const state = fixtureDimState(m, r, have);
  const run = (o: object) => () => s.run('fixture.dimension', { roomId: r.id, viewId: view.id, ...o });
  // Skupina vypnutá jen v tomto pohledu: kóty tu jsou, klik je ukáže.
  const off = have.find((d) => !layerState(m.display, view, d.annotationLayerId).visible)?.annotationLayerId;
  if (off)
    return {
      ...{ state: 'some', sign: '+', title: 'Zapne skupinu kót v tomto pohledu' },
      note: `skupina ${m.display.layers[off]?.name ?? ''} je tu vypnutá, ukázat`,
      act: () => s.run('view.setLayerState', { viewId: view.id, layerId: off, visible: true }),
    };
  if (state === 'none' && fixtureDims(m, r.id).length)
    return {
      ...{ state, sign: '+', title: 'Okótuje osy i v této sadě, kóty v druhé sadě zůstanou' },
      ...{ note: `${inSets(otherDimStyles(m, r.id, view))}, přidat i sem`, act: run({}) },
    };
  const [note, sign] = NOTE[state];
  return state === 'all'
    ? { state, sign, note, title: 'Smaže kóty os v půdorysu', act: run({ remove: true }) }
    : { state, sign, note, title: 'Okótuje osy předmětů v půdorysu', act: run({}) };
}

function Dims({ s, r }: P) {
  const line = useMemo(() => dimsLine(s, r), [s.model, s.view, r]);
  return (
    <button
      type="button"
      class="fx-line"
      data-testid="fixture-dims"
      aria-pressed={line.state === 'all'}
      title={line.title}
      onClick={() => line.act()}
    >
      <span>
        <b>Kóty</b>
        <small>{line.note}</small>
      </span>
      <i aria-hidden="true">{line.sign}</i>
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
  if (!ids.size && !viewFixtureDims(s.model, r.id, s.view).length) return null;
  // Sušička na pračce je v modelu s ní jeden kus, předměty jsou dva.
  const stacked = [...ids].filter((id) => {
    const it = s.model.items[id];
    return !!it && hasDryerOnTop(s.model, it);
  }).length;
  const area = (roomInfo(s.model, r).area / 1e6).toFixed(2).replace('.', ',');
  return (
    <div class="fx-room" data-testid="fixture-room">
      <header>
        <b>{roomLabel(s.model, r.id)}</b>
        <small>{`${area} m² · ${withFronts(ids.size + stacked, roomFronts(s.model, r).length)}`}</small>
      </header>
      <Dims s={s} r={r} />
      <Tags s={s} r={r} />
      {ids.size > 0 && <Drawing s={s} r={r} ids={ids} />}
    </div>
  );
}

export const RoomFixtures = (p: P) => (flag('zarizovaci-predmety') ? <Shown {...p} /> : null);
