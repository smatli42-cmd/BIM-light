// Čalounění dílce v příkazech kování (STAV-calouneni 2): strana desky, odsazení, pole, tloušťka a míry vzoru jen pro
// tento kus. Ostatní druhy kování tato pole nemají a čalounění nemá počet ani polohu.
import type { CabinetFitting } from '../../cabinet/fittings.ts';
import {
  INSET_EDGES,
  UPHOLSTERY_SIDES,
  type InsetEdge,
  type UpholsteryFields,
} from '../../cabinet/upholstery-types.ts';
import { freeUpholsterySide, sidesOf, upholsterySide } from '../../cabinet/upholstery-side.ts';
import type { Board, Cabinet } from '../../cabinet/types.ts';
import type { ItemParams } from '../../item/types.ts';
import { PARAMS_SCHEMA } from '../item/shared.ts';
import { S, type JsonSchema } from '../schema.ts';
import { fail } from '../types.ts';

const orNull = (x: JsonSchema): JsonSchema => ({ oneOf: [x, { type: 'null' }] });
const count = (d: string) => orNull({ type: 'integer', minimum: 1, maximum: 20, description: d });
const inset = (d: string) => S.number(d, { minimum: 0, maximum: 3000 });

export const UPHOLSTERY_SCHEMA: Record<string, JsonSchema> = {
  side: orNull(
    S.enumOf(
      UPHOLSTERY_SIDES,
      'čalounění: strana desky – vodorovná top / bottom, po čele front / back, bok left / right; null = ' +
        'nahoře, vpředu, u boku dovnitř kusu (když tam čalounění už je, druhá strana)',
    ),
  ),
  inset: orNull({
    ...S.object(
      {
        left: inset('zleva'),
        right: inset('zprava'),
        bottom: inset('zdola, u vodorovné desky zepředu'),
        top: inset('shora, u vodorovné desky zezadu'),
      },
      [],
    ),
    description: 'čalounění: odsazení od hran plochy v mm při pohledu na ni zvenku; null = bez odsazení',
  }),
  cols: count('čalounění: počet polí vedle sebe (výchozí 1)'),
  rows: count('čalounění: počet polí nad sebou, u vodorovné desky za sebou (výchozí 1)'),
  gap: orNull(S.number('čalounění: spára mezi poli (mm, výchozí 5)', { minimum: 0, maximum: 500 })),
  thickness: orNull(
    S.number('čalounění: tloušťka pěny (mm) jen pro tento kus; null = podle typu', {
      minimum: 1,
      maximum: 500,
    }),
  ),
  params: orNull({
    ...PARAMS_SCHEMA,
    description:
      'čalounění: míry vzoru jen pro tento kus { klíč: hodnota } podle cabinet.partTemplates › params ' +
      '(rozteč, prošití, zaoblení, podklad…); hodnota null = podle typu, params null = všechny podle typu',
  }),
};

type Nullable<T> = { [K in keyof T]?: T[K] | null };
export type UpholsteryInput = Omit<Nullable<UpholsteryFields>, 'params'> & {
  params?: Readonly<Record<string, ItemParams[string] | null>> | null;
};
const KEYS = ['side', 'inset', 'cols', 'rows', 'gap', 'thickness', 'params'] as const;
/** Pole ostatního kování, která čalounění nemá. */
const OTHER = ['count', 'x', 'z', 'spacing', 'length', 'height'];

/** Pole jen pro správný druh kování – jinak by se zadaná hodnota tiše ztratila. */
export function checkUpholsteryKeys(kind: string, p: Record<string, unknown>): void {
  const bad = (kind === 'upholstery' ? OTHER : KEYS).filter((k) => p[k] !== undefined && p[k] !== null);
  if (bad.length)
    fail(
      'invalid-params',
      kind === 'upholstery'
        ? `${bad.join(', ')}: čalounění tato pole nemá (side, inset, cols, rows, gap, thickness, params)`
        : `${bad.join(', ')}: jen u čalounění (kind upholstery)`,
    );
}

/** Slovník bez prázdných hodnot; prázdný = undefined. */
function trimmed<T>(o: Readonly<Record<string, T | null | undefined>>): Record<string, T> | undefined {
  const own = Object.entries(o).filter((e): e is [string, T] => e[1] !== null && e[1] !== undefined);
  return own.length ? Object.fromEntries(own) : undefined;
}

const mergedInset = (old: CabinetFitting['inset'], p: UpholsteryInput['inset']) => {
  if (p === undefined) return old;
  const all: Partial<Record<InsetEdge, number>> = p === null ? {} : { ...old, ...p };
  return trimmed(Object.fromEntries(INSET_EDGES.map((k) => [k, Math.round(all[k] ?? 0) || null])));
};

/** Pole čalounění s novými hodnotami; null = výchozí (pole se neuloží). */
export function mergedUpholstery(f: CabinetFitting, p: UpholsteryInput): UpholsteryFields {
  const pick = <K extends 'side' | 'cols' | 'rows' | 'gap' | 'thickness'>(k: K) => {
    const v = p[k] === undefined ? f[k] : p[k];
    return v === undefined || v === null ? {} : { [k]: typeof v === 'number' ? Math.round(v * 10) / 10 : v };
  };
  const [ins, params] = [
    mergedInset(f.inset, p.inset),
    p.params === undefined ? f.params : p.params === null ? undefined : trimmed({ ...f.params, ...p.params }),
  ];
  return {
    ...{ ...pick('side'), ...pick('cols'), ...pick('rows'), ...pick('gap'), ...pick('thickness') },
    ...(ins && { inset: ins }),
    ...(params && { params }),
  };
}

/** Strana musí být širokou plochou dílce (sedák nahoře nebo dole, opěrák vpředu nebo vzadu). */
export function checkSide(b: Board, side: UpholsteryFields['side']): void {
  const sides = sidesOf(b);
  if (side && !sides.includes(side))
    fail('invalid-params', `side: dílec ${b.name} jde čalounit jen na straně ${sides.join(' nebo ')}`);
}

/** Nové čalounění bez strany jde na volnou stranu desky: druhé na téže ploše by leželo v prvním. */
export function onFreeSide(c: Cabinet, f: CabinetFitting): CabinetFitting {
  const b = f.kind === 'upholstery' && !f.side && c.boards.find((x) => x.id === f.host);
  if (!b) return f;
  const side =
    freeUpholsterySide(c, b) ??
    fail('invalid-params', `dílec ${b.id} už má čalounění z obou stran – zadej side a odsazení inset`);
  return side === upholsterySide(c, b, undefined) ? f : { ...f, side };
}

/** Na jinak otočeném dílci dosavadní strana neplatí – čalounění vezme jeho výchozí nebo volnou. */
export function onNewHost(
  c: Cabinet,
  f: CabinetFitting,
  p: UpholsteryInput & { host?: string },
): CabinetFitting {
  const b = f.kind === 'upholstery' && p.host && !p.side && c.boards.find((x) => x.id === p.host);
  if (!b || !f.side || sidesOf(b).includes(f.side)) return f;
  const { side: _old, ...rest } = f;
  return onFreeSide(c, rest);
}
