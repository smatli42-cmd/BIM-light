// Zalamování textu v tabulce (docs/STAV-styly-tabulek.md 4, pokyn 2027-01-02): jednopísmenná předložka drží se slovem
// za sebou a sloupec zná šířku, při které se žádné slovo nedělí. Data jsou vymyšlená.
import { describe, expect, it } from 'vitest';
import { plainTextWidth, tableTextWidth, wrapTableText } from './measure.ts';
import { must, project, T, texts } from './testing.ts';

const P = { font: 'Calibri', size: 2.5, bold: false, italic: false, upper: false, spacing: 0 };
const wrap = (text: string, fits: string, plain = false, slack = 0) =>
  wrapTableText(P, text, tableTextWidth(P, fits) + 0.01, { split: true, plain, slack });

describe(`${T} 4: zalamování`, () => {
  it(`${T} 4: předložka ani spojka nezůstane na konci řádku ani sama`, () => {
    expect(wrap('Pracovna s knihovnou', 's knihovnou')).toEqual(['Pracovna', 's knihovnou']);
    expect(wrap('Šatna a sklad v suterénu', 'v suterénu')).toEqual(['Šatna', 'a sklad', 'v suterénu']);
    expect(wrap('Pokoj i v podkroví', 'i v podkroví')).toEqual(['Pokoj', 'i v podkroví']);
    expect(wrap('V koupelně', 'V koupelně')).toEqual(['V koupelně']);
    // O kousek užší: předložka se slovem zasáhne do okraje buňky. Ještě užší se dělí jako dlouhé slovo, předložka sama nezůstane.
    expect(wrap('Pracovna s knihovnou', 'knihovnou', false, 3)).toEqual(['Pracovna', 's knihovnou']);
    for (const line of wrap('Pracovna s knihovnou', 'knihovnou')) expect(line.trim()).not.toBe('s');
    // Písmeno na konci textu nemá za sebou slovo.
    expect(wrap('Skříň typ A', 'Skříň typ')).toEqual(['Skříň typ', 'A']);
  });

  it(`${T} 1: bez stylu se text zalomí jako dosud`, () => {
    expect(
      wrapTableText(P, 'Pracovna s knihovnou', plainTextWidth(P, 'Pracovna s'), { split: true, plain: true }),
    ).toEqual(['Pracovna s', 'knihovnou']);
  });

  it(`${T} 4: při šířce podle nejdelšího slova se žádné slovo nedělí, o kousek užší už ano`, () => {
    const { f, draw, look, places } = project();
    f.run('room.update', { roomId: Object.keys(f.model.rooms)[1] ?? '', name: 'Pracovna s knihovnou' });
    f.run('schedule.setStyle', {
      scheduleIds: Object.keys(f.model.schedules),
      styleId: 'tabulka-tmave-zahlavi',
    });
    const word = must(places().columns.find((c) => c.key === 'name')?.word);
    const shown = () => texts(draw()).map((t) => t.text);
    look({ columns: { name: { width: word } } });
    expect(shown()).toEqual(expect.arrayContaining(['Pracovna', 's knihovnou', 'Název']));
    look({ columns: { name: { width: word - 4 } } });
    expect(shown()).not.toContain('s knihovnou');
    // I nadpis sloupce je slovo, které se nemá dělit.
    look({ columns: { number: { label: 'Označení' } } });
    const number = places().columns.find((c) => c.key === 'number');
    look({ columns: { number: { width: number?.word ?? 0 } } });
    expect(shown()).toContain('Označení');
  });
});
