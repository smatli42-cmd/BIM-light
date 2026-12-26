// Nastavit čalounění a kování (docs/maketa-menu-nabytku.md 3.5, 3.6 a 4, etapa 3). Čalounění má set-soft.tsx, tady jsou
// konzole, trny, háčky, lišta, úchyty, kolečka a nožky – stejná pole jako dosavadní FittingProps.
import {
  FITTING_PREFIX,
  fittingSide,
  fittingSides,
  type Board,
  type CabinetFitting,
  type MountSide,
} from '@bim-light/core';
import { pickedBoardsOf } from '../../session/cabinet-board.ts';
import { Select } from '../cabinet-panel/fields.tsx';
import { BracketTiles } from '../cabinet-panel/part-tiles.tsx';
import { sideName } from '../item-place/face-names.ts';
import { take } from '../item-place/take.ts';
import { OptNum } from '../stair/StairFields.tsx';
import type { MenuCtx } from './ctx.ts';
import { Act, Note, Section } from './parts.tsx';
import { SetSoft } from './set-soft.tsx';

export type FittingCtx = {
  readonly x: MenuCtx;
  readonly f: CabinetFitting;
  readonly b: Board;
  readonly tid: string;
  readonly upd: (p: Record<string, unknown>) => void;
};

type P = FittingCtx;

type Field = readonly [
  key: 'count' | 'spacing' | 'length' | 'x' | 'z' | 'height',
  label: string,
  first: string,
];
/** Číselná pole podle druhu; prázdné = výchozí hodnota. */
function fieldsOf(f: CabinetFitting, b: Board): readonly Field[] {
  const where: readonly Field[] = [
    ['x', b.orientation === 'side' ? 'Zepředu' : 'Zleva', 'na střed'],
    ['z', 'Od spodku', '¾ desky'],
  ];
  switch (f.kind) {
    case 'hook':
      return [['count', 'Počet', '1'], ['spacing', 'Rozteč', '150'], ...where];
    case 'hangerRail':
      return [['length', 'Délka', '600'], ...where];
    case 'bracket':
    case 'pin':
      return [['count', 'Počet', 'podle rozpětí']];
    default:
      return [['count', 'Počet', '4']];
  }
}

/** Přesune hotové háčky nebo lištu na jiné místo, stranu nebo desku. */
function moveAgain({ x: { s, c }, f }: P) {
  if (f.kind !== 'hook' && f.kind !== 'hangerRail') return;
  const { count, spacing, length } = f;
  const own = f.kind === 'hook' ? { count: count ?? 1, spacing: spacing ?? 150 } : { length: length ?? 600 };
  const job = { kind: 'fitting', fitting: f.kind, moving: f.id, ...own } as const;
  take(s, c, { tile: '', template: '', name: 'Přesunout jinam', params: {}, face: null, job });
}

function Hardware(p: P) {
  const { x, f, b, tid, upd } = p;
  const { s, c } = x;
  const sides = fittingSides(f.kind, b);
  return (
    <>
      {f.kind === 'bracket' && (
        <Section title="Tvar konzole">
          <BracketTiles s={s} c={c} f={f} />
        </Section>
      )}
      <Section title="Rozměry a místo">
        <div class="cp-row2 cm-popis">
          {sides.length > 0 && (
            <Select
              label={b.orientation === 'flat' ? 'U hrany' : 'Strana desky'}
              testid={`${tid}-side`}
              value={fittingSide(c, b, f) ?? ''}
              items={sides.map(
                (k) => [k, b.orientation === 'flat' ? EDGE_OF[k] : sideName(c, b, k)] as const,
              )}
              on={(side) => upd({ side })}
            />
          )}
          {fieldsOf(f, b).map(([k, label, first]) => (
            <OptNum
              key={k}
              label={label}
              testid={`${tid}-${k}`}
              value={f[k] ?? null}
              placeholder={first}
              on={(v) => upd({ [k]: v })}
            />
          ))}
        </div>
      </Section>
      {(f.kind === 'hook' || f.kind === 'hangerRail') && (
        <>
          <div class="cm-tlac">
            <Act testid="cm-fit-move" run={() => moveAgain(p)}>
              Přesunout jinam
            </Act>
          </div>
          <Note>Háčky a lištu jde i táhnout v pohledu. Alt vypne přichycení.</Note>
        </>
      )}
    </>
  );
}
const EDGE_OF: Readonly<Record<MountSide, string>> = {
  back: 'Zadní',
  front: 'Přední',
  left: 'Levá',
  right: 'Pravá',
  top: 'Horní',
  bottom: 'Spodní',
};

/** Vlastnosti vybraného čalounění nebo kování. */
export function SetFitting({ x }: { x: MenuCtx }) {
  const { s, c } = x;
  const id = pickedBoardsOf(c.id)[0];
  const f = c.fittings?.find((q) => FITTING_PREFIX + q.id === id);
  const b = f && c.boards.find((q) => q.id === f.host);
  if (!f || !b) return null;
  const upd: P['upd'] = (patch) =>
    void s.run('cabinet.updateFitting', { cabinetId: c.id, fittingId: f.id, ...patch });
  const p: P = { x, f, b, tid: `fitting-${f.id}`, upd };
  return (
    <div class="cm-dnes" data-testid="fitting-props">
      {f.kind === 'upholstery' ? <SetSoft {...p} /> : <Hardware {...p} />}
    </div>
  );
}
