// AI scénář – schodiště etapa K1c (navrh-schodiste-2 část 2.4 bod 3, doplněk E8; ČSN 73 4130): totéž co volba
// „V zalomení“ v nástroji a v info boxu jedním příkazem z registru. AI přečte lomy (stair.get › turns), přepne
// lom na zabíhavé stupně a zpět (stair.setFootprint › turn), posune výstupní čáru (stair.setDivision ›
// walkline) a u úzkého kosého stupně vybere hotovou opravu z stair.check.
import { describe, expect, it } from 'vitest';
import { itemRow, must, start, viewStyle } from './scenario-helpers.ts';

const P = 'navrh-schodiste-2 / K1c';

interface Get {
  zones: { kind: string }[];
  turns: { turn: number; kind: string; zones: number[] }[];
  flights: { going: number; walkline: { x: number; y: number }[] }[];
}
interface Check {
  findings: { key: string; fixes?: { command: string; args: Record<string, unknown> }[] }[];
}

/** L doleva s podestou: ramena 1 500 a 1 300, šířka 1 200 (stísněné). */
const L = [
  {
    kind: 'flight',
    left: [
      { x: 0, y: 600 },
      { x: 1500, y: 600 },
    ],
    right: [
      { x: 0, y: -600 },
      { x: 1500, y: -600 },
    ],
  },
  {
    kind: 'landing',
    outline: [
      { x: 1500, y: -600 },
      { x: 2700, y: -600 },
      { x: 2700, y: 600 },
      { x: 1500, y: 600 },
    ],
  },
  {
    kind: 'flight',
    left: [
      { x: 1500, y: 600 },
      { x: 1500, y: 1900 },
    ],
    right: [
      { x: 2700, y: 600 },
      { x: 2700, y: 1900 },
    ],
  },
];

describe(`AI scénář: ${P} – zabíhavé stupně ve stopě po zónách`, () => {
  it(`${P}: lom na zabíhavé a zpět, výstupní čára, úzký stupeň opravený nabídnutou opravou`, () => {
    const c = start();
    c.ai.call('storey.create', { name: '2.NP', elevation: 3000, height: 3000 });
    const [id] = c.ai.call<string[]>('stair.create', {
      storeyId: c.storeyId,
      footprint: L,
      railings: 'none',
    });
    const get = () => c.ai.call<Get>('stair.get', { stairId: id });
    expect(get().turns).toEqual([{ turn: 1, kind: 'landing', zones: [1, 2, 3] }]);

    c.ai.call('stair.setFootprint', { stairId: id, turn: 1, as: 'winders' });
    expect(get().zones.map((z) => z.kind)).toEqual(['flight']);
    expect(get().turns[0]?.kind).toBe('winders');

    // Stísněné L: kontrola nabídne opravy, AI jednu vybere a zavolá – nález zmizí.
    const findings = () => must(c.ai.call<Check[]>('stair.check', { stairId: id })[0]).findings;
    const narrow = must(findings().find((f) => f.key === 'winders'));
    const fix = must(narrow.fixes?.find((f) => f.command === 'stair.update'));
    c.ai.call(fix.command, fix.args);
    expect(findings().some((f) => f.key === 'winders')).toBe(false);

    // Výstupní čára 300 od pravého (vnějšího) okraje místo normových 400.
    c.ai.call('stair.setDivision', { stairId: id, walkline: { from: 'right', offset: 300 } });
    expect(must(get().flights[0]?.walkline[0]).y).toBeCloseTo(-300, 3);

    c.ai.call('stair.setFootprint', { stairId: id, turn: 1, as: 'landing' });
    expect(get().zones.map((z) => z.kind)).toEqual(['flight', 'landing', 'flight']);
  });

  it(`${P}: schodiště nad sebou – čísla stupňů navazují (stair.get › below, firstNumber), styl numbering`, () => {
    const c = start();
    const [second = ''] = c.ai.call<string[]>('storey.create', {
      name: '2.NP',
      elevation: 3000,
      height: 3000,
    });
    c.ai.call('storey.create', { name: '3.NP', elevation: 6000, height: 3000 });
    const [lower = ''] = c.ai.call<string[]>('stair.create', { storeyId: c.storeyId, footprint: L });
    const [upper = ''] = c.ai.call<string[]>('stair.create', { storeyId: second, footprint: L });
    const get = (id: string) =>
      c.ai.call<{ below: string | null; firstNumber: number }>('stair.get', { stairId: id });
    expect(get(upper)).toMatchObject({ below: lower, firstNumber: 19 });
    // Volba stylu: každé schodiště od 1 (styl pohledu, ne schodiště).
    const { styleId } = viewStyle(c);
    expect(itemRow(c, { styleId }, 'stair.numbers').options.numbering?.value).toBe('building');
    c.ai.call('display.setItems', {
      styleId,
      items: { 'stair.numbers': { options: { numbering: 'stair' } } },
    });
    expect(itemRow(c, { styleId }, 'stair.numbers').options.numbering?.value).toBe('stair');
  });
});
