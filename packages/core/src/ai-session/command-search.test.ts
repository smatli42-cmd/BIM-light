// Hledání příkazů pro AI (command.find): co uživatel řekne česky – v různých pádech, s diakritikou i bez – najde správný
// příkaz mezi prvními. Slova jsou z nových funkcí a z hledání, která dřív vracela nic nebo nesouvisející příkazy.
import { describe, expect, it } from 'vitest';
import { createCoreRegistry } from '../commands/all.ts';
import { ACTION_WORDS, AREA_WORDS } from './command-words.ts';
import { areaOf, canonicalName } from './command-search.ts';
import { findCommands } from './command-tools.ts';

const P = 'základy 6, 15 / command.find česky';
const registry = createCoreRegistry();
const find = (query: string, limit = 6) =>
  findCommands(registry, { query, limit }) as {
    total: number;
    hint?: string;
    results: { name: string; input?: unknown }[];
  };
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const CASES: readonly (readonly [string, string])[] = [
  ['čalounění', 'cabinet.addFitting'],
  ['čalouněný panel', 'cabinet.addFitting'],
  ['3D pohled na výkres', 'sheet.place'],
  ['perspektiva na výkres', 'sheet.place'],
  ['export výkresů do PDF', 'sheet.exportPdf'],
  ['vytisknout výkres', 'sheet.exportPdf'],
  ['typ popisky', 'labelType.create'],
  ['popiska', 'label.add'],
  ['typ zábradlí', 'railingType.update'],
  ['typ trámu', 'beamType.update'],
  ['vlastní díl nábytku', 'cabinet.partTemplates'],
  ['podnož stolu', 'cabinet.setTable'],
  ['madlo', 'cabinet.setHandle'],
  ['střešní okno', 'roofWindow.place'],
  ['zkopírovat', 'selection.copy'],
  ['kopírovat stěnu', 'wall.copy'],
  ['skryj čáru', 'view.hideLine'],
  ['skrýt čáru ve výkresu', 'view.hideLine'],
  ['vrátit skryté čáry', 'view.unhideLines'],
  ['zrcadlit', 'selection.transform'],
  ['otočit stěnu', 'wall.rotate'],
  ['posun stěny', 'wall.move'],
  ['smazat prvek', 'selection.delete'],
  ['rozdělit stěnu', 'wall.split'],
  ['spojit stěny', 'wall.connect'],
  ['zásuvka', 'electro.create'],
  ['razítko', 'titleBlock.create'],
  ['zaoblit roh pracovní desky', 'worktop.setCorners'],
  ['výkaz místností', 'schedule.create'],
  ['založ dům na pasech', 'foundation.createUnderWalls'],
  ['základový pas', 'footing.create'],
  ['obrys základů pro výkop', 'foundation.excavation'],
];

describe(P, () => {
  it.each(CASES)(`${P}: „%s“ najde %s mezi prvními šesti, i bez diakritiky`, (query, name) => {
    for (const q of [query, plain(query)])
      expect(
        find(q).results.map((r) => r.name),
        q,
      ).toContain(name);
  });

  it(`${P}: tabulka slov ukazuje jen na oblasti a slovesa, která v registru jsou`, () => {
    const names = registry.toolDescriptions().map((t) => t.name);
    const areas = new Set([...names.map(areaOf), '*Type']);
    for (const [word, list] of AREA_WORDS)
      for (const a of list) expect(areas.has(a), `${word} → ${a}`).toBe(true);
    const verbs = names.map((n) => n.split('.').slice(1).join('.'));
    for (const [word, list] of ACTION_WORDS)
      expect(
        list.some((v) => verbs.some((x) => x.startsWith(v))),
        word,
      ).toBe(true);
  });

  it(`${P}: nenalezeno = rada, co dál; parametry jen u prvních výsledků (kratší odpověď)`, () => {
    expect(find('kvantový fluktuátor')).toMatchObject({ total: 0, hint: expect.stringMatching(/bez query/) });
    const many = find('stěna', 40).results;
    expect(many[0]?.input).toBeDefined();
    expect(many.at(-1)?.input).toBeUndefined();
  });

  it(`${P}: jméno s podtržítkem (jako nástroje MCP) platí taky`, () => {
    expect(canonicalName(registry, 'wall_move')).toBe('wall.move');
    expect(canonicalName(registry, 'nic_neni')).toBe('nic_neni');
    expect(find('wall_move')).toMatchObject({ total: 1, results: [{ name: 'wall.move' }] });
  });
});
