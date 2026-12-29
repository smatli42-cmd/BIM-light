// Okno Založit pod stěnami (maketa N2): seznam stěn s typem a délkou, výšky, deska a kolik betonu vznikne. Řádek
// zvýrazní stěnu v půdorysu a naopak; „Vybrat stěny v půdorysu“ pustí klikání do výkresu, okno zůstane vidět.
// Čísla jsou z náhledu téhož příkazu, který spustí Založit (foundation.createUnderWalls).
import {
  BASE_SLAB,
  BURIED_WHY,
  footingLength,
  hasBaseSlab,
  round2,
  totalQuantities,
  type FootingSolved,
  type Id,
} from '@bim-light/core';
import { useEffect } from 'preact/hooks';
import {
  closeUnderWalls,
  createUnderWalls,
  footingDefaults,
  newFootingTop,
  newFootingType,
  plannedFootings,
  skippedWalls,
  underWalls,
  underWallsParams,
  wallRows,
  type SkippedWalls,
  type UnderWalls,
  type WallRow,
} from '../../session/footing-state.ts';
import { zoomPlan } from '../../interaction/surface.ts';
import type { Session } from '../../session/session.ts';
import { Button } from '../kit/Button.tsx';
import { Dialog } from '../kit/Dialog.tsx';
import { useSession } from '../use-session.ts';
import { BottomField, dec, EXPECTED_TOP, mm, TopFields, TypeField } from './fields.tsx';

const strips = (n: number) => `${n} ${n === 1 ? 'pas' : n < 5 ? 'pasy' : 'pasů'}`;

/** Typ pasu pod stěnou; nezaškrtnutá příčka stojí na desce. */
function TypeCell({ s, u, row, on }: { s: Session; u: UnderWalls; row: WallRow; on: boolean }) {
  if (!on && !row.bearing) return <>stojí na desce</>;
  const ids = row.walls.map((w) => w.wallId);
  return (
    <TypeField
      s={s}
      short
      value={u.types.get(ids[0] ?? '') ?? newFootingType(s)?.ref ?? ''}
      testid="under-walls-type"
      onPick={(ref) => {
        for (const id of ids) u.types.set(id, ref);
        s.changed();
      }}
    />
  );
}

interface RowsProps {
  readonly s: Session;
  readonly u: UnderWalls;
  readonly planned: ReadonlyMap<Id, FootingSolved>;
  readonly skipped: SkippedWalls;
}

/** Proč zaškrtnutá stěna pas nedostane; u skupiny příček kolik z nich. */
function Skipped({ row, skipped }: { row: WallRow; skipped: SkippedWalls }) {
  const n = row.walls.filter((w) => skipped.ids.has(w.wallId)).length;
  if (!n) return null;
  return (
    <div class="warn" data-testid="under-walls-skipped">
      {n < row.walls.length ? `${n}× ` : ''}Pas nedostane: {BURIED_WHY}.
    </div>
  );
}

function Row({ s, u, row, planned, skipped }: RowsProps & { readonly row: WallRow }) {
  const ids = row.walls.map((w) => w.wallId);
  const on = ids.filter((id) => u.picked.has(id));
  const all = on.length === ids.length;
  const toggle = () => {
    for (const id of ids)
      if (all) u.picked.delete(id);
      else u.picked.add(id);
    s.changed();
  };
  const hover = (next: readonly Id[]) => {
    u.hover = next;
    s.changed();
  };
  const length = on.reduce((t, id) => {
    const f = planned.get(id);
    return t + (f ? footingLength(f) : 0);
  }, 0);
  const lit = ids.some((id) => u.hover.includes(id));
  return (
    <tr
      class={`${on.length ? '' : 'off'}${lit ? ' lit' : ''}`}
      data-testid="under-walls-row"
      onMouseEnter={() => hover(ids)}
      onMouseLeave={() => hover([])}
      onClick={(e) => (e.target as HTMLElement).tagName === 'TD' && toggle()}
    >
      <td>
        <input
          type="checkbox"
          aria-label={`${row.name} ${row.place}`}
          checked={all}
          ref={(el) => {
            if (el) el.indeterminate = on.length > 0 && !all;
          }}
          onChange={toggle}
        />
      </td>
      <td>
        {row.name}
        <Skipped row={row} skipped={skipped} />
      </td>
      <td>{row.place}</td>
      <td>
        <TypeCell s={s} u={u} row={row} on={on.length > 0} />
      </td>
      <td class="r">{length ? mm(length) : '–'}</td>
    </tr>
  );
}

function Heights({ s, u }: { s: Session; u: UnderWalls }) {
  const d = footingDefaults(s);
  const floor = s.model.storeys[u.storeyId]?.elevation ?? 0;
  const set = (p: Partial<typeof d>) => (Object.assign(d, p), s.changed());
  return (
    <div class="ft-two">
      <TopFields
        value={newFootingTop(s)}
        floor={floor}
        current={floor + EXPECTED_TOP}
        testid="under-walls"
        onSet={(top) => set({ top })}
      />
      <BottomField bottom={d.bottom} floor={floor} testid="under-walls" onSet={(bottom) => set({ bottom })} />
    </div>
  );
}

function SlabRow({ s, u }: { s: Session; u: UnderWalls }) {
  if (hasBaseSlab(s.model, u.storeyId))
    return <p class="muted">Pasy doběhnou pod nosnou desku, která v projektu už je.</p>;
  return (
    <label class="check">
      <input
        type="checkbox"
        data-testid="under-walls-slab"
        checked={u.slab}
        onChange={(e) => {
          u.slab = e.currentTarget.checked;
          s.changed();
        }}
      />
      Základová deska {BASE_SLAB.mark}: železobeton 150, štěrk 150
    </label>
  );
}

/** Co vznikne, nebo proč to nejde. */
function Summary(p: { s: Session; u: UnderWalls; list: readonly FootingSolved[]; why: string | null }) {
  const { s, u, list, why } = p;
  if (!u.picked.size) return <p class="muted">Zaškrtni stěny, které mají dostat základ.</p>;
  if (!list.length)
    return (
      <p class="warn" data-testid="under-walls-why">
        {why ?? 'S těmito výškami to nejde: základová spára musí být pod horním lícem.'}
      </p>
    );
  const slab = u.slab && !hasBaseSlab(s.model, u.storeyId) ? ' a deska' : '';
  const verb = list.length === 1 || list.length > 4 ? 'Vznikne' : 'Vzniknou';
  return (
    <p class="muted" data-testid="under-walls-summary">
      {verb} {strips(list.length)}
      {slab}. Beton pasů {dec(round2(totalQuantities(list).concrete))} m³. Jeden krok Zpět.
    </p>
  );
}

function Walls({ rows, ...p }: RowsProps & { readonly rows: readonly WallRow[] }) {
  return (
    <table class="ft-walls">
      <thead>
        <tr>
          <th />
          <th>Stěna</th>
          <th />
          <th>Typ</th>
          <th class="r">délka</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <Row key={row.key} {...p} row={row} />
        ))}
      </tbody>
    </table>
  );
}

/** Klikání stěn ve výkresu: okno zůstane, jen pustí myš za sebe. */
function PickButton({ s, u }: { s: Session; u: UnderWalls }) {
  return (
    <button
      type="button"
      class={u.picking ? 'btn active' : 'btn'}
      data-testid="under-walls-pick"
      aria-pressed={u.picking}
      onClick={(e) => {
        // Klávesy (Esc) patří výkresu, ne tlačítku okna.
        e.currentTarget.blur();
        u.picking = !u.picking;
        u.hover = [];
        s.changed();
      }}
    >
      {u.picking ? 'Hotovo s výběrem' : 'Vybrat stěny v půdorysu'}
    </button>
  );
}

const freeText = (n: number) =>
  n === 0
    ? 'všechny nosné stěny základ mají'
    : `${n} ${n === 1 ? 'nosná stěna' : n < 5 ? 'nosné stěny' : 'nosných stěn'} bez základu`;

/** Po otevření posune půdorys do volného místa vedle okna, ať je celý dům s náhledem pasů vidět. */
function useRoomForPlan(s: Session) {
  useEffect(() => {
    const canvas = document.querySelector('[data-testid="drawing-canvas"]')?.getBoundingClientRect();
    const box = document.querySelector('[data-testid="under-walls"]')?.getBoundingClientRect();
    const covered = canvas && box ? Math.max(0, canvas.right - box.left) : 0;
    // V úzkém okně prohlížeče vedle okna místo nezbývá – půdorys zůstane, jak je.
    if (canvas && covered < canvas.width * 0.7) zoomPlan(s, false, covered);
    s.changed();
  }, [s]);
}

export function UnderWallsDialog({ s }: { s: Session }) {
  useSession(s);
  const u = underWalls(s);
  return u && <Opened s={s} u={u} />;
}

/** Otevřené okno; samostatná část, ať se po každém otevření půdorys znovu posune vedle něj. */
function Opened({ s, u }: { s: Session; u: UnderWalls }) {
  useRoomForPlan(s);
  const rows = wallRows(s.model, u.storeyId);
  const params = underWallsParams(s, u);
  const list = plannedFootings(s, 'foundation.createUnderWalls', params);
  const skipped = skippedWalls(s, params);
  const planned = new Map(list.flatMap((f) => (f.wall ? [[f.wall.id, f] as const] : [])));
  return (
    <Dialog
      title="Založit pod stěnami"
      note={`${s.model.storeys[u.storeyId]?.name ?? ''} · ${freeText(rows.filter((r) => r.bearing).length)}`}
      testid="under-walls"
      class={u.picking ? 'under-walls picking' : 'under-walls'}
      modal
      enter="outside"
      onClose={() => closeUnderWalls(s)}
      footStart={<PickButton s={s} u={u} />}
      footEnd={
        <>
          <Button testid="under-walls-cancel" onClick={() => closeUnderWalls(s)}>
            Zrušit
          </Button>
          <Button
            kind="primary"
            testid="under-walls-create"
            disabled={!list.length}
            onClick={() => {
              createUnderWalls(s, u);
              // Půdorys byl posunutý vedle okna; po založení zase vyplní celou plochu.
              if (!underWalls(s)) zoomPlan(s, false);
            }}
          >
            Založit
          </Button>
        </>
      }
    >
      <Walls s={s} u={u} rows={rows} planned={planned} skipped={skipped} />
      <Heights s={s} u={u} />
      <SlabRow s={s} u={u} />
      <Summary s={s} u={u} list={list} why={skipped.message} />
    </Dialog>
  );
}
