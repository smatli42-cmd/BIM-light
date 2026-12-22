// Ukázka 3D pohledu na výkrese (?ukazka=3d-na-vykrese): dům s podkrovím a list, na kterém je vedle půdorysu
// axonometrie 1:100, řez domem ve 3D, perspektiva a skříň po dílcích.
import type { Id } from '../ids/index.ts';
import { at } from './loft-house-plan.ts';
import { LOFT_HOUSE } from './loft-house.ts';
import type { Sample, SampleContext } from './types.ts';

const byName = (items: Readonly<Record<Id, { id: Id; name: string }>>, name: string): Id =>
  Object.values(items).find((x) => x.name === name)?.id ?? '';

/** Pohledy s uloženou kamerou: celý dům, řez domem s krovem a skříň s otevřenými dvířky. */
function views(c: SampleContext) {
  const make = (params: Record<string, unknown>) => c.run('view3d.create', params)[0] ?? '';
  const styled = { fromViewId: byName(c.model.views3d, 'Řez domem s krovem') };
  const whole = { ...styled, sectionBox: null };
  const house = make({
    ...{ ...whole, name: 'Axonometrie domu' },
    camera: { direction: 'south-east', projection: 'axonometric' },
  });
  c.run('view3d.setRenderMode', { viewId: house, mode: 'hidden-lines' });
  const eye = make({
    ...{ ...whole, name: 'Pohled od zahrady' },
    camera: {
      ...{ projection: 'perspective', focalLength: 32, aspect: 1.5 },
      ...{ position: { x: -5500, y: -12500, z: 1700 }, target: { x: 5000, y: 2500, z: 3000 } },
    },
  });
  c.run('view3d.setScale', { viewId: eye, paperWidth: 190 });
  const cut = styled.fromViewId;
  c.run('view3d.setCamera', { viewId: cut, direction: 'south-west', projection: 'axonometric' });
  const wardrobe = Object.values(c.model.cabinets).find((x) => x.mark === 'S8')?.id;
  const cabinet = make({
    ...{ ...whole, name: 'Skříň S8 – dílce', elementIds: [wardrobe], openCabinets: true },
    camera: { direction: 'south-east', projection: 'axonometric' },
  });
  c.run('view3d.setScale', { viewId: cabinet, scale: 25 });
  return { house, eye, cut, cabinet };
}

export const VIEW_3D_ON_SHEET_SCENE: Sample = {
  key: '3d-na-vykrese',
  title: '3D pohled na výkrese – axonometrie, řez domem, perspektiva a skříň po dílcích',
  kind: 'scena',
  date: '2026-12-22',
  description:
    'Dům s podkrovím a výkres „3D pohledy domu“ (Obsah › Výkresy): vedle půdorysu axonometrie 1:100, řez domem ' +
    's krovem, perspektiva od zahrady (má šířku v mm místo měřítka) a skříň S8 pod šikminou po dílcích. Zkus: Obsah › 3D › ' +
    '„Axonometrie domu“, dům natoč a stiskni Uložit pohled kamery – výkres se překreslí; hotové směry jsou ' +
    'v nabídce Směr. Další pohled na výkres přetáhneš z Organizátoru, sloupec Projekt › 3D pohledy.',
  build(c) {
    LOFT_HOUSE.build(c);
    const v = views(c);
    const folderId = Object.values(c.model.sheetFolders)[0]?.id;
    const format = { key: 'A2', landscape: true };
    const [sheetId] = c.run('sheet.create', { folderId, name: '3D pohledy domu', format });
    const plan = c.run('view.save', { viewId: byName(c.model.views, 'Půdorys 1.NP') })[0] ?? '';
    c.run('view.rename', { viewId: plan, name: 'Půdorys 1.NP – přehled' });
    c.run('view.setMany', { viewIds: [plan], scale: 100 });
    const place = (kind: string, id: Id, x: number, y: number) =>
      c.run('sheet.place', { sheetId, source: { kind, id }, at: at(x, y) });
    place('view', plan, 110, 305);
    place('view3d', v.house, 280, 315);
    place('view3d', v.cut, 460, 315);
    place('view3d', v.eye, 125, 130);
    place('view3d', v.cabinet, 300, 125);
  },
};
