// Ochrany a omezení v místě (navrh-situace kap. 8, etapa S4). Odpovědi služeb jsou skutečné, uložené 25. 12. 2026.
import { describe, expect, it, vi } from 'vitest';
import { createCoreRegistry } from '../../commands/all.ts';
import { Editor } from '../../commands/editor.ts';
import { sequentialIds } from '../../ids/index.ts';
import { createEmptyProject } from '../../model/create.ts';
import { siteProblem } from '../../terrain/valid.ts';
import { fetchLimits, NO_ANSWER } from './fetch.ts';
import { limitsNet, PLACES, askOf } from './fixtures/replies.ts';
import { limitLines, movedNote } from './list.ts';
import { askedRings } from './outline.ts';
import { askUrl, ASKS, type AskKey } from './services.ts';
import type { LimitKind, LimitRow } from './types.ts';
import { limitsCommand } from '../download.ts';
import type { JtskPoint } from '../../terrain/types.ts';

const T = 'navrh-situace S4';
const DAY = '2026-12-25';
type Where = keyof typeof PLACES;
const ask = async (place: Where, broken?: (url: string) => unknown) => {
  const net = limitsNet(place, broken);
  const { rows } = await fetchLimits(net, PLACES[place], DAY);
  return { net, rows, row: (k: LimitKind) => rows.find((r) => r.kind === k) as LimitRow };
};
const down = (part: string) => (url: string) => {
  if (url.includes(part)) throw new Error('výpadek');
  return undefined;
};

describe(`${T} 1: ano a ne podle místa`, () => {
  it('Riegrovy sady: památková zóna ano, Q100 ne', async () => {
    const { row } = await ask('riegrovy');
    expect(row('zone')).toMatchObject({ state: 'yes', text: 'Vinohrady, Žižkov, Vršovice', checked: DAY });
    expect(row('flood')).toMatchObject({ state: 'no', text: 'mimo' });
    expect(row('protection').text).toMatch(/^Ochranné pásmo památkové rezervace/);
    expect(row('archaeology')).toMatchObject({ state: 'yes', text: 'ÚAN II, pásmo' });
    expect(row('radon')).toMatchObject({
      state: 'info',
      text: 'střední, z mapy 1 : 50 000; pro stavbu změřit',
    });
    expect(row('tree')).toMatchObject({ state: 'yes', text: 'Dub uherský' });
    expect(row('soil')).toMatchObject({ state: 'info', text: expect.stringMatching(/^226\d\d/) });
    expect(row('monument').text).toMatch(/^\d+ \(/);
    expect(row('boreholes').text).toMatch(/^\d+ v databázi, nejbližší hloubky [\d,]+ a [\d,]+ m$/);
    for (const k of ['water', 'nature', 'ground'] as const) expect(row(k)).toMatchObject({ state: 'no' });
  });

  it('Kampa: Q100 ano, aktivní zóna ne', async () => {
    const { row } = await ask('kampa');
    expect(row('flood').state).toBe('yes');
    expect(row('flood').text).toMatch(/^Q100 Vltava.*aktivní zóna ne$/);
    expect(row('zone')).toMatchObject({ state: 'yes', text: 'rezervace Praha' });
  });

  it('územní plán program nezjišťuje, řekne kde ho najít', async () => {
    const { row } = await ask('kampa');
    expect(row('plan')).toMatchObject({ state: 'unknown', text: expect.stringMatching(/národní geoportál/) });
  });
});

describe(`${T} 2: „nezjištěno“ není „ne“`, () => {
  it('jedna služba neodpoví: její řádky jsou nezjištěné, ostatní vyplněné', async () => {
    const all = (await ask('riegrovy')).rows;
    const { rows, row } = await ask('riegrovy', down('ags.vuv.cz'));
    expect(row('flood')).toMatchObject({ state: 'unknown', text: 'nezjištěno' });
    expect(row('water').state).toBe('unknown');
    const rest = (list: readonly LimitRow[]) => list.filter((r) => r.kind !== 'flood' && r.kind !== 'water');
    expect(rest(rows)).toEqual(rest(all));
  });

  it.each([
    ['chyba se stavem 200', { error: { code: 400, message: 'Failed' } }],
    ['prázdný objekt', {}],
    ['stránka místo dat', 'Údržba'],
    ['prvek bez údajů', { features: [{}] }],
  ])('%s je nezjištěno u každé vrstvy, „ne“ nezůstane nikde', async (_, reply) => {
    const { rows } = await ask('riegrovy', (url) => (url.includes('radon50') ? undefined : reply));
    expect(rows.filter((r) => r.state === 'no')).toEqual([]);
    expect(rows.filter((r) => r.state === 'yes')).toEqual([]);
  });

  it('výpadek kterékoli jediné vrstvy nikdy nedá čisté „ne“ a u nálezu to řádek řekne', async () => {
    for (const place of ['riegrovy', 'kampa'] as const) {
      const full = await ask(place);
      for (const key of Object.keys(ASKS) as AskKey[]) {
        const { rows } = await ask(place, (url) => {
          if (askOf(url) === key) throw new Error('výpadek');
          return undefined;
        });
        const changed = rows.filter((r, i) => JSON.stringify(r) !== JSON.stringify(full.rows[i]));
        // Menší povodně leží uvnitř Q100: mimo Q100 na nich nezáleží.
        // ÚAN IV rozhoduje jen tam, kde není ÚAN I ani II.
        const idle = key === 'finds4' || (place === 'riegrovy' && (key === 'flood20' || key === 'flood5'));
        if (idle) expect(changed).toEqual([]);
        else {
          expect(changed.length, `${place} ${key}`).toBe(1);
          expect(changed[0]?.text, `${place} ${key}`).toMatch(/nezjištěno/);
          expect(changed[0]?.state, `${place} ${key}`).not.toBe('no');
        }
      }
    }
  });

  it('radon bez hodnoty je nezjištěný; neúplný výčet to řekne', async () => {
    const radon = await ask('riegrovy', (u) => (u.includes('radon50') ? { features: [] } : undefined));
    expect(radon.row('radon').state).toBe('unknown');
    const more = await ask('riegrovy', (u) =>
      u.includes('Vrtna') ? { features: [{ attributes: { hloubka: 8 } }], exceededTransferLimit: true } : undefined,
    );
    expect(more.row('boreholes').text).toMatch(/^víc než 1 v databázi/);
  }); // prettier-ignore

  it('nález bez kódu půdy a výpadek dotazu na památku přímo v místě jsou nezjištěno, ne „není“', async () => {
    const { row } = await ask('riegrovy', (u) => {
      const key = askOf(u);
      if (key.endsWith('Here')) throw new Error('výpadek');
      if (key.endsWith('Near')) return { features: [] };
      return key === 'soil' ? { features: [{ attributes: { nazev: null } }] } : undefined;
    });
    expect(row('monument')).toMatchObject({ state: 'unknown', text: 'nezjištěno' });
    expect(row('soil')).toMatchObject({ state: 'unknown', text: 'nezjištěno' });
  });

  it('desítky nálezů se zkrátí a seznam se uloží celý', async () => {
    const many = (field: string) => ({
      features: Array.from({ length: 60 }, (_, i) => ({
        attributes: { [field]: `${'Dlouhé jméno '.repeat(6)}${i}` },
      })),
    });
    const { rows, row } = await ask('riegrovy', (u) => {
      const key = askOf(u);
      if (/^nature|birds|habitats/.test(key)) return many('NAZEV');
      if (/^finds/.test(key)) return many('Nazev');
      return /^slide|mined/.test(key) ? many('nazev') : undefined;
    });
    expect(row('nature').text).toMatch(/a další \(59\)/);
    const editor = new Editor(createEmptyProject(sequentialIds()), {
      registry: createCoreRegistry(),
      newId: sequentialIds(9),
    });
    const [name, params] = limitsCommand(PLACES.riegrovy, rows);
    expect(editor.execute(name, params)).toMatchObject({ ok: true });
  });

  it('neodpoví nikdo: nic se neuloží, důvod je česky', async () => {
    await expect(ask('riegrovy', down('https'))).rejects.toThrow(NO_ANSWER);
  });
});

describe(`${T}: co odejde ze sítě`, () => {
  it('jen obrys místa na služby z návrhu, adresa do 2 000 znaků', async () => {
    const { net } = await ask('kampa');
    expect(new Set(net.asked.map((u) => u.split('/')[2]))).toEqual(
      new Set(['geoportal.npu.cz', 'ags.vuv.cz', 'gis.nature.cz', 'mapy.geology.cz', 'ags.cuzk.gov.cz']),
    );
    expect(net.asked.every((u) => u.length < 2000 && !/Kampa/.test(decodeURIComponent(u)))).toBe(true);
  });

  it('složitý obrys i mnoho pozemků se vejde do adresy a zůstane na místě', () => {
    const [e, n] = [-741_700, -1_044_000];
    const round = (k: number, r: number, c: number): JtskPoint[] =>
      Array.from({ length: k }, (_, i) => [
        e + c + r * Math.cos((i / k) * 2 * Math.PI),
        n + (r + (i % 2) * 3) * Math.sin((i / k) * 2 * Math.PI),
      ]);
    const many = Array.from({ length: 30 }, (_, i) => round(4, 8, i * 20));
    for (const rings of [[round(900, 60, 0)], many]) {
      const out = askedRings(rings);
      expect(askUrl('boreholes', out).length).toBeLessThan(2000);
      const xs = out.flat().map((p) => p[0]);
      const own = rings.flat().map((p) => p[0]);
      expect(Math.abs(Math.min(...xs) - Math.min(...own))).toBeLessThan(6);
      expect(Math.abs(Math.max(...xs) - Math.max(...own))).toBeLessThan(6);
    }
  });

  it('obrys v dotazu je o půl metru menší, soused se společnou hranicí se nepočítá', () => {
    const [ring] = askedRings([PLACES.kampa.rings[0] as JtskPoint[]]);
    const xs = (ring ?? []).map((p) => p[0] - PLACES.kampa.at[0]);
    expect([Math.min(...xs), Math.max(...xs)].map((v) => Math.round(v * 10) / 10)).toEqual([-11.5, 11.5]);
  });
});

describe(`${T}: uložení seznamu`, () => {
  const editor = () => {
    const e = new Editor(createEmptyProject(sequentialIds()), { registry: createCoreRegistry(), newId: sequentialIds(7) });
    const run = (name: string, p: unknown) => {
      const r = e.execute(name, p);
      if (!r.ok) throw new Error(r.error.message);
    };
    run('project.setGeoreference', { sjtskY: 741_694.91, sjtskX: 1_043_966.31, rotationDeg: 0, elevationBpv: 240 });
    const row = (k: LimitKind) => limitLines(e.model).find((r) => r.kind === k);
    return { e, run, row };
  }; // prettier-ignore

  it('opakované zjištění: výpadek nesmaže starší údaj a jeho den, ruční zápis služba nepřepíše', async () => {
    const { e, run, row } = editor();
    const first = await ask('riegrovy');
    const place = { label: 'okolí počátku projektu', at: PLACES.riegrovy.at };
    run(...limitsCommand(place, first.rows));
    run('site.setLimits', {
      rows: [
        { kind: 'plan', state: 'info', text: 'OB, čistě obytné', checked: DAY, source: 'geoportál města' },
      ],
    });
    const later = (await ask('riegrovy', down('npu.cz'))).rows.map((r) => ({ ...r, checked: '2027-02-01' }));
    run(...limitsCommand(place, later));
    expect(row('zone')?.row).toMatchObject({ state: 'yes', checked: DAY });
    expect(row('flood')?.row).toMatchObject({ state: 'no', checked: '2027-02-01' });
    expect(row('plan')?.row).toMatchObject({ text: 'OB, čistě obytné', origin: 'other' });
    run('site.setLimits', { rows: [{ kind: 'plan', state: 'unknown', text: '', checked: DAY }] });
    expect(row('plan')).toMatchObject({ state: 'unknown' });
    expect(siteProblem(e.model.site)).toBeNull();
    e.undo();
    expect(row('plan')?.state).toBe('info');
  });

  it('jiné místo: starý seznam se nepřenese a program řekne, že nesedí', async () => {
    const { e, run, row } = editor();
    run(...limitsCommand({ label: 'okolí počátku projektu', at: PLACES.riegrovy.at }, (await ask('riegrovy')).rows));
    expect(movedNote(e.model)).toBeNull();
    run('project.setGeoreference', { sjtskY: 743_808.6, sjtskX: 1_043_300.9, rotationDeg: 0, elevationBpv: 190 });
    expect(movedNote(e.model)).toMatch(/platí pro jiné místo/);
    const kampa = (await ask('kampa', down('npu.cz'))).rows;
    run(...limitsCommand({ label: 'okolí počátku projektu', at: PLACES.kampa.at }, kampa));
    expect(row('zone')).toMatchObject({ state: 'unknown' });
    expect(movedNote(e.model)).toBeNull();
  }); // prettier-ignore

  it('chybný seznam se neuloží ani nenačte', () => {
    const { e } = editor();
    const bad = e.execute('site.setLimits', { rows: [{ kind: 'zone', state: 'no', text: 'mimo', checked: '25. 12.' }] });
    expect(bad.ok).toBe(false);
    const site = { id: 'a', parcels: [], images: [], limits: { place: { label: 'x', at: [0, 0] }, rows: [] } };
    expect(siteProblem(site)).toBe('ochrany a omezení');
  }); // prettier-ignore

  it('bez onRow i s ním přijde každý řádek jednou', async () => {
    const onRow = vi.fn();
    await fetchLimits(limitsNet('riegrovy'), PLACES.riegrovy, DAY, onRow);
    expect(onRow).toHaveBeenCalledTimes(13);
  });
});
