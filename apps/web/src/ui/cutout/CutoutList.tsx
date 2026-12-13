// Výřezy v info boxu (E4e, za přepínačem e4e): seznam výřezů pracovní desky nebo dílce skříně. Ruční výřez
// jde upravit (tvar obdélník / kruh, odstup od hran a posun šipkami – CutoutPlace; rozměr, zaoblení, natočení
// – cutout.update) a odebrat; výřez podle tvaru jen posunout a natočit; výřez předmětu (dřez) jen ke čtení.
// Přidání: u desky kliknutím do desky (nástroj cutoutPlace), tvar z 2D kresby (deska, vodorovný dílec), u dílce
// kliknutím do dílce v editoru skříně (board-cutout-place.ts) a výřez pro sifon.
import {
  boardPlaneView,
  cutoutLabel,
  type Board,
  type Cabinet,
  type Cutout,
  type Worktop,
} from '@bim-light/core';
import { flag } from '../../flags.ts';
import type { Session } from '../../session/session.ts';
import { Num } from '../stair/StairFields.tsx';
import { CutoutPlace } from './CutoutPlace.tsx';
import { startCutoutPlacing } from '../../session/cutout-pick.ts';
import { startBoardCutoutPlacing } from '../../session/board-cutout-place.ts';
import { pickBoard } from '../../session/cabinet-board.ts';
import { editorOpenFor, openCabinetEditor } from '../../session/section-windows.ts';

type Host = { worktopId: string } | { cabinetId: string; boardId: string };
const r1 = (v: number) => Math.round(v * 10) / 10;

function Fields({ s, host, c }: { s: Session; host: Host; c: Cutout }) {
  const set = (k: string, v: unknown) => s.run('cutout.update', { ...host, cutoutId: c.id, [k]: v });
  const num = (k: keyof Cutout & string, label: string) => (
    <Num label={label} testid={`cutout-${k}-${c.id}`} value={r1(Number(c[k]))} on={(v) => set(k, v)} />
  );
  return (
    <div class="cutout-fields">
      {c.shape !== 'polygon' && (
        <label>
          Tvar{' '}
          <select
            data-testid={`cutout-shape-${c.id}`}
            value={c.shape}
            onChange={(e) => set('shape', e.currentTarget.value)}
          >
            <option value="rect">obdélník</option>
            <option value="circle">kruh</option>
          </select>
        </label>
      )}
      <CutoutPlace s={s} host={host} c={c} />
      {c.shape !== 'polygon' && num('width', c.shape === 'circle' ? 'Průměr (mm)' : 'Délka (mm)')}
      {c.shape === 'rect' && num('depth', 'Šířka (mm)')}
      {c.shape === 'rect' && num('radius', 'Zaoblení (mm)')}
      {num('angle', 'Natočení (°)')}
    </div>
  );
}

function Rows({ s, host, cutouts }: { s: Session; host: Host; cutouts: readonly Cutout[] }) {
  return (
    <ul class="cutouts" data-testid="cutout-list">
      {cutouts.map((c) => (
        <li key={c.id} data-testid={`cutout-${c.id}`}>
          {cutoutLabel(c)}
          {c.source ? (
            <span class="hint"> (předmět)</span>
          ) : (
            <>
              <button
                data-testid={`cutout-remove-${c.id}`}
                title="Odebrat výřez"
                onClick={() => s.run('cutout.remove', { ...host, cutoutId: c.id })}
              >
                ✕
              </button>
              <Fields s={s} host={host} c={c} />
            </>
          )}
        </li>
      ))}
    </ul>
  );
}

/** Výběr uzavřeného tvaru z 2D kresby podlaží (input.shapes) – převezme ho jako výřez. */
function ShapePick({ s, host, storeyId }: { s: Session; host: Host; storeyId: string }) {
  const q = s.editor.query('input.shapes', { storeyId, closedOnly: true });
  const shapes = q.ok ? (q.data as { id: string; name: string; area?: number }[]) : [];
  const pick = (id: string) => id && s.run('cutout.addShape', { ...host, shapeId: id });
  return (
    <label title="Uzavřený tvar nakreslený 2D kresbou v půdorysu nad deskou (řetězová čára, kružnice, šrafa)">
      Výřez podle tvaru{' '}
      <select data-testid="cutout-shape-pick" value="" onChange={(e) => pick(e.currentTarget.value)}>
        <option value="">{shapes.length ? '– tvar z 2D kresby –' : '– nakresli uzavřený tvar –'}</option>
        {shapes.map((x) => (
          <option key={x.id} value={x.id}>
            {x.name} {x.area ?? ''} m²
          </option>
        ))}
      </select>
    </label>
  );
}

export function WorktopCutouts({ s, w }: { s: Session; w: Worktop }) {
  if (!flag('e4e')) return null;
  const host = { worktopId: w.id };
  return (
    <fieldset class="ib-sub" data-testid="worktop-cutouts">
      <legend>Výřezy</legend>
      <Rows s={s} host={host} cutouts={w.cutouts ?? []} />
      <button
        data-testid="worktop-cutout-add"
        title="Klikni pak do desky, kam má výřez přijít (Esc zruší)"
        onClick={() => startCutoutPlacing(s, { worktopId: w.id, width: 500, depth: 400, radius: 10 })}
      >
        Přidat výřez
      </button>
      <ShapePick s={s} host={host} storeyId={w.storeyId} />
    </fieldset>
  );
}

/** Přidat výřez u dílce: editor skříně (otevře se), velký pohled na rovinu dílce, klik do dílce ho položí. */
function placeInEditor(s: Session, c: Cabinet, b: Board, width: number, depth: number) {
  if (!editorOpenFor(s, c.id)) openCabinetEditor(s, c.id);
  pickBoard(s, c.id, b.id);
  startBoardCutoutPlacing(s, {
    cabinetId: c.id,
    boardId: b.id,
    width,
    depth,
    radius: 10,
    view: boardPlaneView(b),
  });
}

export function BoardCutouts({ s, c, b }: { s: Session; c: Cabinet; b: Board }) {
  if (!flag('e4e')) return null;
  const host = { cabinetId: c.id, boardId: b.id };
  const size = (v: number) => Math.max(20, Math.min(200, Math.round(v - 40)));
  return (
    <fieldset class="ib-sub" data-testid="board-cutouts">
      <legend>Výřezy</legend>
      <Rows s={s} host={host} cutouts={b.cutouts ?? []} />
      <button
        data-testid="board-cutout-add"
        title="Klikni pak do dílce v editoru skříně, kam má výřez přijít (Esc zruší)"
        onClick={() => placeInEditor(s, c, b, size(b.length), size(b.width))}
      >
        Přidat výřez
      </button>
      {b.orientation !== 'side' && (
        <button
          data-testid="board-siphon"
          onClick={() => s.run('cabinet.siphonCutout', { cabinetId: c.id, boardId: b.id })}
        >
          Výřez pro sifon
        </button>
      )}
      {b.orientation === 'flat' && <ShapePick s={s} host={host} storeyId={c.storeyId} />}
    </fieldset>
  );
}
