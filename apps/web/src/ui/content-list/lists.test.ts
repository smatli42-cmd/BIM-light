import { describe, expect, it } from 'vitest';
import { longModel } from '../../testing/long-model.ts';
import { levelText, projectGroups } from './project-items.ts';
import { fold, marked, searchGroups } from './search.ts';
import { allItems, type ListGroup } from './types.ts';
import { divideViews, filterViews, viewItems, type Division } from './view-items.ts';

const m = longModel();
const storeyId = Object.values(m.storeys).find((x) => x.name === '1.NP')?.id ?? '';
const project = projectGroups(m, storeyId);
const views = viewItems(m);
const by = (d: Division, items = views) => divideViews(m, items, d).filter((g) => g.items.length);
const titles = (gs: readonly ListGroup[]) => gs.map((g) => `${g.title} ${allItems(g).length}`);
const group = (gs: readonly ListGroup[], title: string) => gs.find((g) => g.title === title) as ListGroup;

describe('navrh-obsah / Projekt A: strom podle druhu', () => {
  it('skupiny jsou v pořadí dnešního Obsahu', () => {
    expect(titles(project).slice(0, 6)).toEqual([
      'Podlaží 4',
      'Řezy 5',
      'Pohledy 6',
      'Výkresy kusů 74',
      'Výkresy obkladu 6',
      '3D 5',
    ]);
    expect(project.slice(6).map((g) => g.title)).toEqual(['Výkazy', 'Skupiny prvků']);
  });

  it('podlaží jdou shora dolů s výškou v metrech', () => {
    expect(project[0]?.items.map((x) => `${x.name} ${x.note}`)).toEqual([
      '3.NP +6,000',
      '2.NP +3,000',
      '1.NP ±0',
      '1.PP −3,000',
    ]);
    expect(levelText(-150)).toBe('−0,150');
  });

  it('pohled kusu nemá uvnitř kusu jeho jméno, celý název zůstává; stejné kusy mají počet', () => {
    const pieces = group(project, 'Výkresy kusů').groups ?? [];
    expect(pieces).toHaveLength(14);
    expect(pieces[0]?.items.map((x) => x.name)).toEqual([
      ...['půdorys', 'čelo', 'bok zleva', 'řez A', 'bok zleva (2)', 'půdorys (2)', '3D'],
    ]);
    expect(pieces[0]?.items[1]?.full).toBe('N01 Kuchyňská linka – čelo');
    expect(pieces.filter((p) => p.suffix).map((p) => `${p.title} ${p.suffix}`)).toEqual([
      'N08 Skříňka pod umyvadlo 2×',
    ]);
  });

  it('3D pohled kusu je jen u kusu, ne mezi 3D domu', () => {
    expect(group(project, '3D').items.every((x) => !x.full.startsWith('N0'))).toBe(true);
  });
});

describe('navrh-obsah / Pohledy A: složky s čísly výkresů', () => {
  it('OB3: složky jsou v pořadí uživatele se všemi druhy, prázdná zůstává a při filtru se schová', () => {
    const all = divideViews(m, views, 'folder');
    expect(titles(all.slice(0, 10))).toEqual([
      ...['Situace 2', 'Půdorysy pro stavbu 7', 'Bourací práce 2', 'Řezy 4', 'Pohledy 4', 'Elektro 4'],
      ...['Nábytek 11', 'Obklady 2', 'Pro investora 4', 'Pro stavební úřad 0'],
    ]);
    const last = (gs: readonly ListGroup[]) => searchGroups(m, gs, '').at(-1)?.title;
    expect(last(all)).toBe('Pro stavební úřad');
    const free = filterViews(views, { free: true, set: null });
    expect(last(divideViews(m, free, 'folder', true))).toBe('Pro investora');
    expect(last(divideViews({ ...m, viewFolders: {} }, viewItems({ ...m, viewFolders: {} }), 'folder'))).toBe(
      'Bez složky',
    );
  });

  it('OB3: pohledy bez složky jsou v jedné skupině s mezinadpisy podle druhu', () => {
    const bare = { ...m, viewFolders: {} };
    const loose = divideViews(bare, viewItems(bare), 'folder').at(-1);
    expect(loose?.items).toHaveLength(40);
    expect([...new Set(loose?.items.map((x) => x.head))]).toEqual([
      ...['Půdorysy', 'Řezy', 'Pohledy', 'Výkresy kusů', 'Výkresy obkladu', '3D', 'Situace'],
    ]);
  });

  it('každé dělení ukáže všechny pohledy', () => {
    for (const d of ['folder', 'sort', 'piece'] as const)
      expect(by(d).reduce((n, g) => n + g.items.length, 0)).toBe(40);
    expect(new Set(by('sheet').flatMap((g) => g.items.map((x) => x.key))).size).toBe(40);
  });

  it('podle výkresu: nahoře bez výkresu, pak složky výkresů a uvnitř podle čísla', () => {
    const gs = by('sheet');
    expect(gs.map((g) => g.title)).toEqual([
      ...['Ještě není na výkresu', 'C Situační výkresy', 'D.1.1 Architektonicko-stavební řešení'],
      ...['D.1.4 Elektro', 'INT Interiér, nábytek a obklady'],
    ]);
    const labels = gs[2]?.items.map((x) => x.view?.sheets[0]?.label ?? '');
    expect(labels).toEqual([...(labels ?? [])].sort());
  });

  it('řádek má měřítko a číslo výkresu; filtr Jen bez výkresu nechá jen volné', () => {
    const front = views.find((x) => x.full === 'N01 Kuchyňská linka – čelo');
    expect([front?.view?.scale, front?.view?.sheets.map((s) => s.label)]).toEqual(['1:20', ['INT.01']]);
    const free = filterViews(views, { free: true, set: null });
    expect(free.length).toBeGreaterThan(10);
    expect(free.every((x) => !x.view?.sheets.length)).toBe(true);
  });

  it('filtr sady nechá jen pohledy s tím stylem', () => {
    const set = Object.values(m.display.styles).find((x) => x.name === 'Elektro')?.id ?? '';
    expect(filterViews(views, { free: false, set })).toHaveLength(4);
  });
});

describe('navrh-obsah 2.2: hledání bez háčků, všechna slova, i podle kusu, místnosti a čísla výkresu', () => {
  const find = (gs: readonly ListGroup[], q: string) =>
    searchGroups(m, gs, q)
      .flatMap(allItems)
      .map((x) => x.full);

  it('najde kus bez háčků a skupiny bez shody zmizí', () => {
    const hit = searchGroups(m, project, 'KUCHYNSKA linka');
    expect(hit.map((g) => g.title)).toEqual(['Výkresy kusů']);
    expect(hit[0]?.groups?.map((g) => g.title)).toEqual(['N01 Kuchyňská linka']);
  });

  it('najde kusy podle místnosti, ve které stojí', () => {
    expect(find(project, 'pracovna čelo')).toEqual(['N14 Pracovní stůl s kontejnerem – čelo']);
  });

  it('číslo výkresu najde pohledy, které na něm leží', () => {
    expect(find(divideViews(m, views, 'folder'), 'int.03')).toEqual([
      'Kuchyně – obklad za linkou, spárořez a poloha zásuvek',
    ]);
  });

  it('zvýrazní nalezené slovo v původním textu', () => {
    expect(marked('Kuchyňská linka', 'kuchyn')).toEqual([
      { text: 'Kuchyň', hit: true },
      { text: 'ská linka', hit: false },
    ]);
    expect(fold('Žluťoučký KŮŇ')).toBe('zlutoucky kun');
  });
});

it('navrh-obsah 2.2: mezinadpis účelu nese každý řez, ukáže se i když hledání první schová', () => {
  const [a, b, c] = Object.values(m.sections).filter((x) => x.kind === 'section' && !x.piece);
  if (!a || !b || !c) throw new Error('scéna nemá řezy');
  const sections = {
    ...m.sections,
    [b.id]: { ...b, purpose: 'furniture' as const },
    [c.id]: { ...c, purpose: 'furniture' as const },
  };
  const list = group(projectGroups({ ...m, sections }, storeyId), 'Řezy').items;
  expect(list.filter((x) => x.head === list.at(-1)?.head)).toHaveLength(2);
});
