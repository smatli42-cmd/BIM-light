// Pole LED pásku a mezera nohou od kraje v příkazech kování (menu nábytku E7): cabinet.addFitting / updateFitting.
import { FITTING_NAMES, type CabinetFitting, type FittingKind } from '../../cabinet/fittings.ts';
import { ledEdges, type LedFields } from '../../cabinet/led.ts';
import type { Board } from '../../cabinet/types.ts';
import { UPHOLSTERY_SIDES } from '../../cabinet/upholstery-types.ts';
import { S, type JsonSchema } from '../schema.ts';
import { fail } from '../types.ts';

const orNull = (x: JsonSchema): JsonSchema => ({ oneOf: [x, { type: 'null' }] });

export type LedInput = { [K in keyof LedFields]?: LedFields[K] | null };

export const LED_SCHEMA: Record<string, JsonSchema> = {
  edge: orNull(
    S.enumOf(
      UPHOLSTERY_SIDES,
      'LED pásek: hrana desky, podél které vede (police a dno front / back / left / right, bok front / back / top / ' +
        'bottom); null = přední, u desky po čele horní',
    ),
  ),
  offset: orNull(
    S.number(
      'LED pásek: mezera od hrany k profilu (mm, výchozí 25); nohy, kolečka a podnož: mezera od kraje dna (z AI 20)',
      { minimum: 0, maximum: 2000 },
    ),
  ),
  ends: orNull(S.number('LED pásek: mezera na obou koncích (mm, výchozí 20)', { minimum: 0, maximum: 2000 })),
  recessed: orNull({
    type: 'boolean',
    description: 'LED pásek: profil zapuštěný do desky (výchozí přisazený)',
  }),
};

const FEET: readonly FittingKind[] = ['foot', 'caster', 'base'];
/** Pole ostatního kování, která pásek nemá – délku bere od desky. */
const NOT_LED = ['count', 'x', 'z', 'spacing', 'length', 'height'];

/** Pole jen pro správný druh – jinak by se zadaná hodnota tiše ztratila. */
export function checkLedKeys(kind: FittingKind, p: Record<string, unknown>): void {
  const given = (keys: readonly string[]) => keys.filter((k) => p[k] !== undefined && p[k] !== null);
  if (kind === 'led') {
    const bad = given(NOT_LED);
    if (bad.length)
      fail(
        'invalid-params',
        `${bad.join(', ')}: LED pásek má délku podle desky (side, edge, offset, ends, recessed)`,
      );
    return;
  }
  const bad = given(['edge', 'ends', 'recessed', ...(FEET.includes(kind) ? [] : ['offset'])]);
  if (bad.length) fail('invalid-params', `${bad.join(', ')}: ${FITTING_NAMES[kind]} tato pole nemá`);
}

/** Pole s novými hodnotami; null = výchozí (neuloží se). Na jinak otočené desce stará hrana neplatí. */
export function mergedLed(f: CabinetFitting, p: LedInput, host: Board | undefined): LedFields {
  const pick = <K extends keyof LedFields>(k: K) => (p[k] === undefined ? f[k] : (p[k] ?? undefined));
  const [edge, offset, ends] = [pick('edge'), pick('offset'), pick('ends')];
  const fits = !edge || !host || ledEdges(host).includes(edge);
  if (!fits && p.edge)
    fail(
      'invalid-params',
      `edge: na dílci ${host?.name} vede LED pásek jen podél ${ledEdges(host as Board).join(' / ')}`,
    );
  return {
    ...(edge && fits && { edge }),
    ...(offset !== undefined && { offset: Math.round(offset) }),
    ...(ends !== undefined && { ends: Math.round(ends) }),
    ...(pick('recessed') && { recessed: true }),
  };
}
