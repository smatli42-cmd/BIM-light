// Kování na dílci v editoru skříně (E4b): seznam kování vybraného dílce (počet, rozteč,
// poloha, délka), nabídka Přidat na levý klik (konzole, trny, háčky, lišta, zrcadlo, polička, úchyty, čalounění) a
// hláška průhybu police. Vše příkazy cabinet.addFitting / updateFitting / removeFitting / addBoard.
import {
  boardBox,
  FITTING_NAMES,
  FITTING_PREFIX,
  nextBoardId,
  shelfSpans,
  type Board,
  type Cabinet,
  type CabinetFitting,
  type LocalBox,
} from '@bim-light/core';
import { useState } from 'preact/hooks';
import { flag } from '../../flags.ts';
import '../../styles/cabinet-e4.css';
import type { Session } from '../../session/session.ts';
import { BracketTiles } from '../cabinet-panel/part-tiles.tsx';
import { OptNum } from '../stair/StairFields.tsx';
import { UpholsteryFields } from './UpholsteryFields.tsx';

/** Hlášky průhybu všech polic skříně (nahoře v panelu). */
export function SpanWarnings({ s, c }: { s: Session; c: Cabinet }) {
  const bad = shelfSpans(s.model, c).filter((x) => x.message);
  if (!bad.length) return null;
  return (
    <div class="cab-warn" data-testid="span-warnings" role="status">
      {bad.map((x) => (
        <p key={x.boardId}>⚠ {x.message}</p>
      ))}
    </div>
  );
}

type Field = readonly [key: 'count' | 'spacing' | 'length' | 'x' | 'z', label: string, placeholder: string];

/** Číselná pole podle druhu kování (prázdné = výchozí hodnota). */
function fieldsOf(f: CabinetFitting): Field[] {
  if (f.kind === 'upholstery') return [];
  const support = f.kind === 'bracket' || f.kind === 'pin';
  const count: Field = ['count', 'Počet', support ? 'podle rozpětí' : f.kind === 'hook' ? '1' : '4'];
  const where: Field[] = [
    ['x', 'Od kraje x (mm)', 'na střed'],
    ['z', 'Výška osy z (mm)', '¾ desky'],
  ];
  if (f.kind === 'hook') return [count, ['spacing', 'Rozteč (mm)', '150'], ...where];
  if (f.kind === 'hangerRail') return [['length', 'Délka (mm)', '600'], ...where];
  return [count];
}

/** Pole jednoho kování a ✕ k odebrání. */
export function FittingFields({ s, c, f }: { s: Session; c: Cabinet; f: CabinetFitting }) {
  const tid = `fitting-${f.id}`;
  return (
    <fieldset class="ib-sub" data-testid={tid}>
      <legend>
        {FITTING_NAMES[f.kind]}{' '}
        <button
          type="button"
          class="link"
          title={f.kind === 'upholstery' ? 'Odebrat čalounění' : 'Odebrat kování'}
          data-testid={`${tid}-remove`}
          onClick={() => s.run('cabinet.removeFitting', { cabinetId: c.id, fittingIds: [f.id] })}
        >
          ✕
        </button>
      </legend>
      {f.kind === 'bracket' && <BracketTiles s={s} c={c} f={f} />}
      {f.kind === 'upholstery' && <UpholsteryFields s={s} c={c} f={f} />}
      {fieldsOf(f).map(([k, label, placeholder]) => (
        <OptNum
          key={k}
          label={label}
          testid={`${tid}-${k}`}
          value={f[k] ?? null}
          placeholder={placeholder}
          on={(v) => s.run('cabinet.updateFitting', { cabinetId: c.id, fittingId: f.id, [k]: v })}
        />
      ))}
    </fieldset>
  );
}

type Add = readonly [key: string, label: string, run: () => void];

/** Co jde na dílec přidat (podle natočení a role). */
function additions(s: Session, c: Cabinet, b: Board): Add[] {
  const fit =
    (kind: string, more: Record<string, unknown> = {}) =>
    () =>
      s.run('cabinet.addFitting', { cabinetId: c.id, kind, host: b.id, ...more });
  if (b.role === 'mirror') return [['mirrorClip', 'Úchyty zrcadla', fit('mirrorClip', { count: 4 })]];
  const soft: Add[] =
    flag('calouneni') && b.role !== 'glass' ? [['upholstery', 'Čalounění', fit('upholstery')]] : [];
  if (b.orientation === 'flat')
    return [['bracket', 'Konzole', fit('bracket')], ['pin', 'Skryté kování (trny)', fit('pin')], ...soft];
  return b.orientation === 'front' ? [...panelAdditions(s, c, b, fit), ...soft] : soft;
}

/** Na obkladovou desku: háčky, lišta, zrcadlo s úchyty, polička s konzolemi (dvojice = jeden krok Zpět). */
function panelAdditions(
  s: Session,
  c: Cabinet,
  b: Board,
  fit: (kind: string, more?: Record<string, unknown>) => () => void,
): Add[] {
  const k = boardBox(b);
  const two = (label: string, board: Record<string, unknown>, fitting: Record<string, unknown>) => () => {
    const mark = s.editor.mark();
    const host = nextBoardId(c.boards);
    s.run('cabinet.addBoard', { cabinetId: c.id, ...board });
    s.run('cabinet.addFitting', { cabinetId: c.id, host, ...fitting });
    s.editor.squash(mark, label);
  };
  return [
    ['hook', 'Háčky (řada 3)', fit('hook', { count: 3, spacing: 150 })],
    ['hangerRail', 'Věšáková lišta', fit('hangerRail', { length: Math.min(600, k.dx - 100) })],
    ['mirror', 'Zrcadlo', two('Přidat zrcadlo', mirrorOn(k), { kind: 'mirrorClip', count: 4 })],
    ['shelf', 'Polička', two('Přidat poličku', shelfOn(k), { kind: 'bracket' })],
  ];
}

/** Zrcadlo 4 mm na střed líce desky (nejvýš 400 × 1 000 mm). */
function mirrorOn(k: LocalBox): Record<string, unknown> {
  const [w, h] = [Math.min(400, k.dx - 100), Math.min(1000, k.dz - 200)];
  const at = { x: k.x + (k.dx - w) / 2, y: k.y - 4, z: k.z + (k.dz - h) / 2 };
  return { role: 'mirror', name: 'zrcadlo', orientation: 'front', ...at, length: w, width: h, thickness: 4 };
}

/** Polička 250 mm před deskou, 300 mm pod horní hranou, přes celou šířku. */
function shelfOn(k: LocalBox): Record<string, unknown> {
  const at = { x: k.x, y: k.y - 250, z: k.z + k.dz - 300 };
  return { role: 'shelfFixed', name: 'polička', orientation: 'flat', ...at, length: k.dx, width: 250 };
}

/** Nabídka Přidat (levý klik otevře, volba zavře). */
function AddMenu({ s, c, b }: { s: Session; c: Cabinet; b: Board }) {
  const [open, setOpen] = useState(false);
  const items = additions(s, c, b);
  if (!items.length) return null;
  return (
    <span class="cab-add-menu">
      <button type="button" data-testid="fitting-add" aria-expanded={open} onClick={() => setOpen(!open)}>
        Přidat kování / doplněk ▾
      </button>
      {open && (
        <div role="menu" class="cab-menu" data-testid="fitting-add-menu">
          {items.map(([key, label, run]) => (
            <button
              key={key}
              type="button"
              role="menuitem"
              data-testid={`fitting-add-${key}`}
              onClick={() => {
                run();
                setOpen(false);
              }}
            >
              {label}
            </button>
          ))}
        </div>
      )}
    </span>
  );
}

/** Kování a průhyb vybraného dílce. */
export function BoardFittings({ s, c, b }: { s: Session; c: Cabinet; b: Board }) {
  const own = (c.fittings ?? []).filter((f) => f.host === b.id);
  const span = shelfSpans(s.model, c).find((x) => x.boardId === b.id);
  return (
    <div data-testid="board-fittings">
      {span && (
        <p class={span.ok ? 'hint' : 'cab-warn'} data-testid="board-span">
          {span.message ?? `Rozpětí ${span.span} mm${span.limit ? ` (doporučeno do ${span.limit} mm)` : ''}`}
        </p>
      )}
      {own.map((f) => (
        <FittingFields key={f.id} s={s} c={c} f={f} />
      ))}
      <AddMenu s={s} c={c} b={b} />
    </div>
  );
}

/** Vybrané kování (`fit:<id>`): pole a nápověda k tahu. */
export function FittingProps({ s, c, id }: { s: Session; c: Cabinet; id: string }) {
  const f = c.fittings?.find((x) => FITTING_PREFIX + x.id === id);
  if (!f) return null;
  return (
    <div data-testid="fitting-props">
      <h3>{f.kind === 'upholstery' ? 'Čalounění dílce' : `Kování: ${FITTING_NAMES[f.kind]}`}</h3>
      <FittingFields s={s} c={c} f={f} />
      <p class="hint">
        {f.kind === 'upholstery'
          ? 'Čalounění se přizpůsobí desce. Delete ho odebere.'
          : 'Háčky a lištu jde táhnout v pohledu (Alt = bez přichycení). Delete kování odebere.'}
      </p>
    </div>
  );
}
