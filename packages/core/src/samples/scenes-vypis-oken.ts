// Ukázka výpisu oken a výpisu dveří (pokyn uživatele 2026-12-26): schéma prvku v měřítku, podoba karty i tabulka,
// výkresy s oběma výpisy. Jen příkazy, stejné jako v okně výkazu.
import { vec } from '../geometry/index.ts';
import { DOORS_SCHEDULE, WINDOWS_SCHEDULE } from '../schedule/defaults.ts';
import { rect } from './scene-helpers.ts';
import type { Sample, SampleContext } from './types.ts';

const [LEN, DEPTH] = [16000, 9000];

/** Stěna obdélníku, jejíž střed je nejblíž bodu. */
function wallNear(c: SampleContext, ids: readonly string[], x: number, y: number): string {
  const d = (id: string) => {
    const w = c.model.elements[id];
    if (w?.category !== 'wall') return Infinity;
    const { start, end } = w.path;
    return Math.hypot((start.x + end.x) / 2 - x, (start.y + end.y) / 2 - y);
  };
  return [...ids].sort((a, b) => d(a) - d(b))[0] ?? '';
}

/** Další kus typu, který už v projektu je (podle názvu šablony), případně zrcadlově. */
function again(c: SampleContext, wallId: string, typeId: string, x: number, y: number, mirror = false) {
  return c.run('window.place', { wallId, typeId, center: vec(x, y), mirror })[0] ?? '';
}

function windows(c: SampleContext, near: (x: number, y: number) => string) {
  const put = (wallId: string, template: string, x: number, y: number) =>
    c.run('window.place', { wallId, template, center: vec(x, y) })[1] ?? '';
  const [bottom, top, left, right] = [
    near(LEN / 2, 0),
    near(LEN / 2, DEPTH),
    near(0, DEPTH / 2),
    near(LEN, DEPTH / 2),
  ];
  const single = put(bottom, 'okno-1k', 1200, 0);
  again(c, bottom, single, 2900, 0);
  again(c, bottom, single, 4600, 0, true);
  // Menší okno do koupelny s vyšším parapetem: vlastní typ, dva kusy v různé výšce = dva řádky výpisu.
  const [small = ''] = c.run('windowType.duplicate', { typeId: single, name: 'Okno koupelnové' });
  c.run('windowType.update', { typeId: small, width: 600, height: 900, sill: 1500 });
  c.run('windowType.setPanel', { typeId: small, path: [], op: 'tilt' });
  again(c, left, small, 0, 2000);
  c.run('window.place', { wallId: left, typeId: small, center: vec(0, 3200), sill: 1200 });
  put(bottom, 'okno-2k', 6900, 0);
  put(bottom, 'okno-3d', 9900, 0);
  put(bottom, 'okno-oblouk', 12700, 0);
  put(bottom, 'okno-kulate', 14800, 0);
  const slope = put(top, 'okno-sikme', 1500, DEPTH);
  again(c, top, slope, 3600, DEPTH, true);
  put(top, 'dvere-balkonove', 6200, DEPTH);
  put(top, 'hs-portal', 10500, DEPTH);
  put(right, 'dvere-vchodove', LEN, 6500);
}

function doors(c: SampleContext) {
  const wall = c.line(vec(0, 4200), vec(LEN, 4200), { typeId: c.type('Příčka 125') });
  const put = (template: string, x: number) =>
    c.run('window.place', { wallId: wall, template, center: vec(x, 4200) })[1] ?? '';
  const single = put('dvere-1k', 1200);
  again(c, wall, single, 2700, 4200);
  again(c, wall, single, 4200, 4200, true);
  put('dvere-sklo', 5700);
  put('dvere-svetlik', 7200);
  put('dvere-bocni', 9000);
  put('dvere-2k', 11200);
  put('dvere-posuvne', 13700);
}

/** Údaje do výpisu, které šablony nemají (vymyšlené). */
function properties(c: SampleContext) {
  const outer = { glazing: 'izolační trojsklo', thermal: '0,85 W/m²K' };
  for (const t of Object.values(c.model.windowTypes)) {
    const balcony = t.library?.itemId === 'dvere-balkonove' || t.library?.itemId === 'hs-portal';
    const fire = t.library?.itemId === 'dvere-1k' ? { fire: 'EI 30 DP3' } : null;
    const props = t.kind === 'window' || balcony ? outer : fire;
    if (props) c.run('windowType.update', { typeId: t.id, props });
  }
}

export const SCHEDULE_PICTURES_SCENE: Sample = {
  key: 'vypis-oken',
  title: 'Výpis oken a výpis dveří se schématy',
  kind: 'scena',
  date: '2026-12-26',
  description:
    'Dům 16 × 9 m s osmi druhy oken a balkonových dveří a sedmi druhy dveří. V Obsahu › Výkazy jsou dva výpisy: ' +
    'Výpis oken jako karty (obrázek nahoře, údaje pod ním) a Výpis dveří jako tabulka s obrázkem v řádku. Oba jsou ' +
    'i na výkresech ve složce Výpisy. Zkus: v okně výkazu vypni Schéma, přepni karty a tabulku, měřítko 1 : 25, kóty ' +
    'rámu; tlačítko Umístit na výkresy; na výkrese Export PDF. Stejné okno zrcadlově nebo s jiným parapetem je zvlášť.',
  build(c) {
    const ids = rect(c, 'Obvodová zateplená 465', LEN, DEPTH);
    windows(c, (x, y) => wallNear(c, ids, x, y));
    doors(c);
    properties(c);
    c.run('schedule.update', { scheduleId: WINDOWS_SCHEDULE.id, form: 'cards' });
    const [folderId] = c.run('sheetFolder.create', { name: 'Výpisy' });
    c.run('sheet.placeSchedule', { scheduleId: WINDOWS_SCHEDULE.id, folderId });
    // Dveře schválně na A3: dlouhý výpis pokračuje na dalších listech.
    const format = { key: 'A3', landscape: true };
    c.run('sheet.placeSchedule', { scheduleId: DOORS_SCHEDULE.id, folderId, format });
  },
};
