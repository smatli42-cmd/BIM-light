// Listy, výkazy a 3D pohledy domu s podkrovím: D.1.1 s půdorysy a řezy (A1, 1:50), list čtyř pohledů (A3, 1:100)
// a vymyšlené údaje do razítka. Jen příkazy z registru.
import type { Id } from '../ids/index.ts';
import type { Vec2 } from '../geometry/index.ts';
import { boxCenter } from '../sheet/layout.ts';
import { sourceBox, sourceInfo } from '../sheet/source.ts';
import type { SheetSource } from '../sheet/types.ts';
import { at, H, styleId, W } from './loft-house-plan.ts';
import type { SampleContext } from './types.ts';

function projectInfo(c: SampleContext) {
  c.run('project.setInfo', {
    values: {
      ...{
        projectName: 'Rodinný dům s podkrovím',
        jobNumber: 'Z-2026-021',
        stage: 'DSP',
        date: '2026-12-22',
      },
      ...{
        buildingName: 'Novostavba rodinného domu',
        site: 'Horní Vzorov',
        address: 'Horní Vzorov, parc. č. 0/0',
      },
      ...{ clientName: 'Rodina Vzorová', officeName: 'Ateliér Vzor', chiefDesigner: 'Ing. arch. Jan Vzorný' },
      ...{ drawnBy: 'Jana Příkladová' },
    },
  });
}

/** Výkazy navíc k výchozím: místnosti obou podlaží, nábytek na míru a spotřebiče. */
function schedules(c: SampleContext): Id {
  const [rooms = ''] = c.run('schedule.create', {
    ...{ source: 'rooms', name: 'Tabulka místností' },
    fields: ['number', 'name', 'area', 'floorFinish'],
  });
  c.run('schedule.create', { source: 'furniture', name: 'Výpis nábytku' });
  c.run('schedule.create', { source: 'appliances', name: 'Spotřebiče' });
  c.run('schedule.create', { source: 'sanitary', name: 'Zařizovací předměty' });
  return rooms;
}

export interface SheetViews {
  readonly plan: Id;
  readonly loft: Id;
  readonly sections: readonly [Id, Id];
}

/** Rozsah hotové kresby v mm pohledu: [x0, y0, x1, y1]; řezy a pohledy mají nahoře místo na výškovou kótu. */
type Extent = readonly [number, number, number, number];
const PLAN: Extent = [-2250, -3465, 13050, 10150];
const PLAN_LOFT: Extent = [-2250, -2250, 13050, 10150];
const ACROSS: Extent = [-3540, -600, 14740, 8641];
const ALONG: Extent = [-1100, -600, 13765, 6906];
const FACADES: Record<string, Extent> = {
  Jižní: [1400, -600, 15030, 8847],
  Východní: [1700, -600, 15330, 8847],
  Severní: [1400, -600, 15030, 8847],
  Západní: [1200, -600, 14830, 8847],
};

/** Umístí kresbu tak, aby levý dolní roh jejího hotového rozsahu ležel v bodě papíru (mm), a ořízne ji na něj. */
function place(c: SampleContext, sheetId: Id, source: SheetSource, corner: Vec2, box: Extent) {
  const now = boxCenter(sourceBox(c.model, source));
  const scale = sourceInfo(c.model, source)?.scale ?? 50;
  const point = at(corner.x + (now.x - box[0]) / scale, corner.y + (now.y - box[1]) / scale);
  const [drawingId] = c.run('sheet.place', { sheetId, source, at: point });
  if (source.kind !== 'section') return;
  const crop = { min: at(box[0], box[1]), max: at(box[2], box[3]) };
  c.run('sheet.cropDrawing', { sheetId, drawingId, crop });
}

/**
 * Listy. Volá se hned po hrubé stavbě: každé umístění kreslí celý pohled a v prázdném domě je to hned (hotový dům
 * by ukázku zdržel o několik sekund), proto je rozsah hotové kresby daný čísly.
 */
export function loftSheets(c: SampleContext, v: SheetViews) {
  projectInfo(c);
  const rooms = schedules(c);
  const [folderId] = c.run('sheetFolder.create', { preset: 'architektura' });
  const sheet = (name: string, key: string) =>
    c.run('sheet.create', { folderId, name, format: { key, landscape: true } })[0] ?? '';
  const main = sheet('Půdorysy a řezy', 'A1');
  place(c, main, { kind: 'view', id: v.plan }, at(27, 296), PLAN);
  place(c, main, { kind: 'view', id: v.loft }, at(345, 321), PLAN_LOFT);
  place(c, main, { kind: 'section', id: v.sections[0] }, at(42, 56), ACROSS);
  place(c, main, { kind: 'section', id: v.sections[1] }, at(451, 93), ALONG);
  // Tabulka roste od horní hrany dolů, rohem je její levý horní bod.
  place(c, main, { kind: 'schedule', id: rooms }, at(693, 557), [0, 0, 0, 0]);
  const facades = sheet('Pohledy', 'A3');
  Object.values(c.model.sections)
    .filter((s) => s.kind === 'elevation')
    .forEach((s, i) => {
      const corner = at(37 + 185 * (i % 2), 192 - 110 * Math.floor(i / 2));
      place(c, facades, { kind: 'section', id: s.id }, corner, FACADES[s.name] ?? ACROSS);
    });
}

/** 3D: podkroví říznuté nad nábytkem, zařízené 1.NP a svislý řez domem přes halu; model zůstává celý. */
export function loft3d(c: SampleContext) {
  const style = { styleId: styleId(c, 'Projekt') };
  const slice = (name: string, south: number, top: number) =>
    c.run('view3d.create', {
      ...{ ...style, name },
      sectionBox: { min: { x: -1200, y: south, z: -700 }, max: { x: W + 1200, y: H + 1400, z: top } },
    });
  slice('Podkroví bez střechy', -3700, 3000 + 1400);
  c.run('view3d.create', { ...style, name: 'Zařízené 1.NP', storeyIds: [c.storeyId] });
  slice('Řez domem s krovem', 5500, 9000);
}
