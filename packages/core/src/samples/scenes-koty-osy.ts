// Testovací scéna – kóty na osu okna a dveří, na líc jádra příčky s přizdívkou a na rám střešního okna (přání ze
// skutečného projektu podkroví 1. 1. 2027). Vymyšlené podkroví 10 × 8 m, jen příkazy.
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import { attic } from './scenes-vikyr.ts';
import type { Sample, SampleContext } from './types.ts';

type Ref = Readonly<Record<string, unknown>>;

const row = (c: SampleContext, refs: readonly Ref[], x: number, y: number) =>
  c.run('dimension.createSet', {
    viewId: c.viewId,
    items: refs.slice(1).map((r, i) => ({ kind: 'linear', refs: [refs[i], r] })),
    point: vec(x, y),
  });

/** Příčka 100 s přizdívkou 50 a omítkami: omítka | zdivo 100 | přizdívka 50 | omítka. */
function liningType(c: SampleContext): Id {
  const base = Object.values(c.model.wallTypes).find((t) => t.name === 'Obvodová zateplená 465');
  const layers = base?.bands[0]?.layers ?? [];
  const finish = layers.find((l) => l.function === 'finish')?.materialId;
  const core = layers.find((l) => l.function === 'core')?.materialId;
  const light = Object.values(c.model.materials).find((m) => /pórobeton/i.test(m.name))?.id ?? core;
  const layer = (materialId: Id | undefined, thickness: number, fn: string) => ({
    ...{ materialId, thickness, function: fn },
  });
  const [id = ''] = c.run('wallType.create', {
    name: 'Příčka 100 s přizdívkou 50',
    layers: [
      layer(finish, 10, 'finish'),
      layer(core, 100, 'core'),
      layer(light, 50, 'insulation'),
      layer(finish, 10, 'finish'),
    ],
  });
  return id;
}

/** Dvě střešní okna; řada kót na boky rámů a řada na osy. */
function roofWindowRows(c: SampleContext, roofId: Id): void {
  const roof = [2500, 7500].map(
    (x) =>
      c.run('roofWindow.place', {
        ...{ roofId, point: vec(x, 1500), template: 'stresni-kyvne-78x118', sill: 1100 },
      })[0] ?? '',
  );
  const frame = (ownerId: Id, edge: number): Ref => ({ outline: 'roofWindow', ownerId, edge });
  row(
    c,
    roof.flatMap((o) => [frame(o, 3), frame(o, 1)]),
    0,
    -2100,
  );
  row(
    c,
    roof.map((o) => frame(o, 4)),
    0,
    -2800,
  );
}

export const AXIS_DIMS_SCENE: Sample = {
  key: 'koty-osy',
  title: 'Kóty na osu okna a dveří, na jádro příčky a na rám střešního okna',
  kind: 'scena',
  date: '2027-01-01',
  description:
    'Podkroví 10 × 8 m v sadě Projekt. Vlevo řada kót na osy dvou oken, uprostřed příčka 100 s přizdívkou 50 ' +
    'okótovaná na líce zdiva, dole dvě střešní okna okótovaná podle rámu (780, ne otvor 830). Zkus: 1) nástroj Kóta ' +
    '(D), najeď doprostřed okna nebo dveří – dole se ukáže „Klik vezme: osu otvoru“; 2) přibliž si příčku, až jsou ' +
    'vrstvy od sebe, a klikni na čáru mezi vrstvami; 3) klikni na boky rámu střešního okna; 4) posuň okno – kóta osy jde ' +
    's ním; 5) táhni jednu kótu řady – jde celá řada, s Altem jen ona.',
  build(c) {
    const projekt = Object.values(c.model.display.styles).find((s) => s.name === 'Projekt')?.id;
    c.run('view.setStyle', { viewId: c.viewId, styleId: projekt });
    const roofId = attic(c);
    const height = { baseStoreyId: c.storeyId, baseOffset: 0, top: { kind: 'height', value: 2600 } };
    const line = (typeId: Id, a: [number, number], b: [number, number]) =>
      c.run('wall.create', {
        ...{ storeyId: c.storeyId, typeId, height },
        path: { kind: 'line', start: vec(...a), end: vec(...b) },
      })[0] as Id;
    // Příčka s přizdívkou a dveřmi, napříč podkrovím.
    const partition = line(liningType(c), [6000, 0], [6000, 8000]);
    const [door = ''] = c.run('window.place', {
      wallId: partition,
      template: 'dvere-1k',
      center: vec(6000, 4000),
    });
    const layer = (boundary: number): Ref => ({ wallId: partition, face: 'layer', boundary });
    const near = (x: number, y: number): Id =>
      Object.values(c.model.elements).find((w) => {
        if (w.category !== 'wall') return false;
        const { start, end } = w.path;
        return Math.hypot((start.x + end.x) / 2 - x, (start.y + end.y) / 2 - y) < 1;
      })?.id ?? '';
    const gableId = near(0, 4000);
    c.run('wall.setHeight', {
      wallIds: [gableId],
      height: { baseOffset: 0, top: { kind: 'height', value: 4800 } },
    });
    const windows = [2400, 5600].map(
      (y) =>
        c.run('window.place', { wallId: gableId, template: 'okno-1k', sill: 850, center: vec(0, y) })[0] ??
        '',
    );
    const axis = (wallId: Id, openingId: Id): Ref => ({ wallId, openingId, face: 'axis' });
    const eave = (y: number): Ref => ({ wallId: near(5000, y), face: 'ref' });
    row(c, [eave(0), ...windows.map((o) => axis(gableId, o)), eave(8000)], -1300, 0);
    row(c, [{ wallId: gableId, face: 'ref' }, layer(2), layer(1)], 0, 6600);
    row(c, [axis(partition, door), axis(gableId, windows[0] ?? '')], 5200, 0);
    c.run('wall.attachRoof', { wallIds: [gableId, partition], roofId });
    const join = (end: string, y: number) =>
      c.run('wall.connect', { wallId: partition, end, toWallId: near(5000, y), at: 'ATPATH' });
    join('start', 0);
    join('end', 8000);
    roofWindowRows(c, roofId);
  },
};
