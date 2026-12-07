// Nálezy ke skladbám podlah u nástupu a výstupu (navrh-schodiste-ai-2 ukázka U1, etapa K3; rozhodl Code 117–119):
// informace „první stupeň nosné konstrukce vyšší o …, poslední nižší o …“ (jádro to už započítalo) a nález, když
// nosný díl skladby počítá s jinou skladbou podlahy, než je v modelu – s opravou „podle skladby podlahy“ (auto).
import type { StairCheck } from './checks-steps.ts';
import type { StairFloorAt } from './floors.ts';
import type { StairGeometry } from './geometry.ts';
import { endDepth } from './parts/ends.ts';
import { onFlight, partsOfKind, type StairEnd, type StairPart } from './parts/types.ts';
import type { Stair } from './types.ts';

const SOURCE = 'BIM-light – skladby podlah u nástupu a výstupu (nosná na nosnou, hrubý × čistý stupeň)';
const TOL = 5;

type Carrier = Extract<StairPart, { kind: 'body' | 'stringer' }>;

const carriers = (parts: readonly StairPart[], flight: number): Carrier[] =>
  [...partsOfKind(parts, 'body'), ...partsOfKind(parts, 'stringer')].filter((p) => onFlight(p, flight));

/** Nález u dílu, který počítá s jinou skladbou podlahy než model. */
function mismatch(s: Stair, p: Carrier, side: 'foot' | 'head', at: StairFloorAt | null): StairCheck | null {
  const end: StairEnd = p[side];
  // Do líce (svislý řez) na desku nedosedá – skladbu podlahy nepotřebuje.
  if (end.shape === 'vertical' || end.auto || !at || Math.abs(end.depth - at.depth) <= TOL) return null;
  const where = side === 'foot' ? 'u nástupu' : 'u výstupu';
  return {
    key: 'floors',
    ok: false,
    text:
      `${p.name}: nosná úroveň ${where} ${Math.round(end.depth)} mm pod podlahou, skladba podlahy v modelu ` +
      `${Math.round(at.depth)} mm`,
    source: SOURCE,
    elementIds: [at.slabId],
    fixes: [
      {
        command: 'stair.setPart',
        args: { stairId: s.id, part: p.id, [side]: { auto: true } },
        effect: `${p.name} ${where}: nosná úroveň podle skladby podlahy (${Math.round(at.depth)} mm)`,
      },
    ],
  };
}

/** Kontroly skladeb podlah (jen schodiště se skladbou dílů). */
export function floorChecks(s: Stair, g: StairGeometry): StairCheck[] {
  const parts = g.type.assembly?.parts ?? [];
  const runs = g.layout.runs;
  if (!parts.length || !runs.length) return [];
  const first = carriers(parts, 0);
  const last = carriers(parts, runs.length - 1);
  const out = [
    ...first.map((p) => mismatch(s, p, 'foot', g.floors.foot)),
    ...last.map((p) => mismatch(s, p, 'head', g.floors.head)),
  ].filter((c): c is StairCheck => !!c);
  const lead = first[0] ?? last[0];
  if (!lead) return out;
  const tread = (f: number) => partsOfKind(parts, 'tread').find((p) => onFlight(p, f))?.thickness ?? 0;
  const foot = first[0] ? endDepth(first[0].foot, g.floors.foot) : 0;
  const head = last[0] ? endDepth(last[0].head, g.floors.head) : 0;
  if (foot <= 0 && head <= 0) return out;
  const up = Math.round(foot - tread(0));
  const down = Math.round(head - tread(runs.length - 1));
  const fromModel = (first[0]?.foot.auto && g.floors.foot) || (last[0]?.head.auto && g.floors.head);
  const say = (v: number, more: string, less: string) => (v >= 0 ? `${more} o ${v}` : `${less} o ${-v}`);
  out.unshift({
    key: 'floors',
    ok: true,
    text:
      `první stupeň nosné konstrukce ${say(up, 'vyšší', 'nižší')} mm, poslední ${say(down, 'nižší', 'vyšší')} mm ` +
      `– skladba podlahy dole ${Math.round(foot)}, nahoře ${Math.round(head)}` +
      (tread(0) ? `, stupnice ${tread(0)}` : '') +
      (fromModel ? ' (z desek modelu)' : ''),
    source: SOURCE,
  });
  return out;
}
