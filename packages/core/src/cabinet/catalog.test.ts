// Nabídka Nábytek (připomínka uživatele 2026-12-11 / 2–3): kategorie skříní, šablony a typy z knihovny,
// hledání; úvodní formulář nové skříně mění tloušťku desek a záda příkazem cabinet.setCorpus.
import { describe, expect, it } from 'vitest';
import { vec } from '../geometry/index.ts';
import { fixture } from '../testing/fixture.ts';
import { furnitureCatalog } from './catalog.ts';
import type { Cabinet } from './types.ts';

const P = 'připomínka uživatele (skříně 2026-12-11 / 2)';

function cab() {
  const f = fixture();
  const [id] = f.run('cabinet.create', {
    storeyId: f.storeyId,
    point: vec(0, 0),
    ...{ width: 800, height: 2000, depth: 600, plinth: 80 },
  });
  const c = () => f.model.cabinets?.[id as string] as Cabinet;
  return { f, id: id as string, c };
}

const names = (g: ReturnType<typeof furnitureCatalog>, cat: string) =>
  g[0]!.categories.find((c) => c.key === cat)!.items.map((i) => i.name);

describe('nabídka Nábytek', () => {
  it(`${P}: druhy Skříně, Židle, Stoly; šablony v kategoriích (šatní, kuchyňské, komody), Vlastní prázdná`, () => {
    const { f } = cab();
    const g = furnitureCatalog(f.model);
    expect(g.map((x) => x.name)).toEqual(['Skříně', 'Židle', 'Stoly']);
    expect(names(g, 'wardrobe')).toContain('Šatní skříň (tyč + police)');
    expect(names(g, 'kitchen-upper')).toEqual(['Kuchyňská horní']);
    expect(names(g, 'custom')).toEqual([]);
  });

  it(`${P}: Uložit do knihovny s kategorií – typ je v ní; bez kategorie ve Vlastní; hledání bez diakritiky`, () => {
    const { f, id } = cab();
    f.run('cabinetType.save', { cabinetId: id, name: 'Botník chodba', category: 'chest' });
    f.run('cabinetType.save', { cabinetId: id, name: 'Moje skříň' });
    const g = furnitureCatalog(f.model);
    expect(names(g, 'chest')).toContain('Botník chodba');
    expect(names(g, 'custom')).toEqual(['Moje skříň']);
    const found = furnitureCatalog(f.model, 'botnik');
    expect(found[0]!.categories.flatMap((c) => c.items.map((i) => i.name))).toEqual(['Botník chodba']);
  });

  it('připomínka uživatele (skříně 2026-12-11 / 3): rozměry korpusu mění tloušťku desek a záda (úvodní formulář)', () => {
    const { f, id, c } = cab();
    f.run('cabinet.setCorpus', { cabinetId: id, thickness: 25, back: false });
    expect(c().boards.find((b) => b.gen === 'side-l')?.thickness).toBe(25);
    expect(c().boards.some((b) => b.gen === 'back')).toBe(false);
    f.run('cabinet.setCorpus', { cabinetId: id, back: true });
    expect(c().boards.some((b) => b.gen === 'back')).toBe(true);
  });
});
