// Testovací scéna „Import DXF“ (docs/navrh-znacky-2d.md, etapa Z4): značky načtené z vymyšleného souboru DXF
// příkazem dxf.import – každý blok samostatná značka – a vložené do půdorysu a pohledu.
import { vec } from '../geometry/index.ts';
import { UKAZKA_DXF } from './dxf-ukazka.ts';
import type { Sample, SampleContext } from './types.ts';

const load = (c: SampleContext, p: Record<string, unknown>) =>
  c.run('dxf.import', { content: UKAZKA_DXF, ...p });

export const ZNACKY_DXF_SCENE: Sample = {
  key: 'znacky-dxf',
  title: 'Import DXF – značky WC, ramínko a postava ze souboru',
  kind: 'scena',
  date: '2026-12-22',
  description:
    'Značky 2D Z4 (?flags=znacky-dxf): WC shora v půdorysu (vlevo, natočené a zmenšené na 0,8) a v pohledu Jih WC ' +
    'zepředu, z boku, ramínko a postava – všechno z jednoho vymyšleného souboru DXF. Knihovna › Značky 2D › ' +
    '„Zkušební soubor DXF“ otevře tentýž soubor v dialogu importu: změň jednotky, velikost, pera a barvy ' +
    'a sleduj náhled; „Importovat DXF…“ načte vlastní soubor.',
  build(c) {
    c.run('wall.chain', {
      storeyId: c.storeyId,
      typeId: c.type('Zdivo 300'),
      points: [vec(0, 0), vec(0, 3000), vec(5000, 3000), vec(5000, 0)],
      closed: true,
    });
    const [top] = load(c, { blocks: ['WC_pudorys'], category: 'sc-sanitary-2d' });
    const [small] = load(c, {
      blocks: ['WC_pudorys'],
      category: 'sc-sanitary-2d',
      name: 'WC zmenšené',
      factor: 0.8,
    });
    const [front, side] = load(c, { blocks: ['WC_pohled', 'WC_bok'], category: 'sc-sanitary-2d' });
    const [hanger] = load(c, { blocks: ['Ramínko – pohled'], category: 'sc-accessories' });
    const [man] = load(c, { blocks: ['Muž – zepředu'], category: 'sc-staffage' });
    c.run('symbol.place', { storeyId: c.storeyId, blockId: top, at: vec(1200, 400) });
    c.run('symbol.place', { storeyId: c.storeyId, blockId: small, at: vec(4600, 1500), angleDeg: 90 });
    const [south] = c.run('section.create', {
      name: 'Jih',
      kind: 'elevation',
      start: vec(-1000, -2000),
      end: vec(6000, -2000),
    });
    const put = (blockId: string | undefined, x: number, y = 0) =>
      c.run('symbol.place', { sectionId: south, blockId, at: vec(x, y), mask: true });
    put(front, 1700);
    put(side, 2600);
    put(hanger, 4300, 1500);
    put(man, 5300);
  },
};
