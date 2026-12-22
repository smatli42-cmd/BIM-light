// Testovací scéna editoru šablon PS6 (docs/maketa-editor-sablon.md, příklad 4.3 návrhu P2b): konferenční stolek
// s policí ze schválené makety – tři kusy v projektu, deska z dubu, nohy z oceli. Zkouška rozsahů má jeden nález
// (výška 300), který jde v editoru opravit. Jen příkazy, data vymyšlená.
import { vec } from '../geometry/index.ts';
import { SHELF_TABLE } from './shelf-table-def.ts';
import type { Sample } from './types.ts';

export const TEMPLATE_EDITOR_SCENE: Sample = {
  key: 'editor-sablon',
  title: 'Editor vlastních šablon PS6 – konferenční stolek s policí ručně, bez AI',
  kind: 'scena',
  date: '2026-12-22',
  description:
    'Tři stolky z jedné vlastní šablony. Zkus: klikni na stolek a v info boxu na „Upravit šablonu“ – otevře se ' +
    'editor. Klikni v kresbě na nohu a u pole Výška na „Umístit“, klikni na kótu šířky a napiš 1400, pusť „Zkouška ' +
    'rozsahů“ a oprav nález u nejmenší výšky. Každou změnu vrátí Zpět a stolky v půdorysu se upraví samy.',
  build(c) {
    c.run('wall.chain', {
      storeyId: c.storeyId,
      typeId: c.type('Zdivo 300'),
      points: [vec(0, 0), vec(6000, 0), vec(6000, 4000), vec(0, 4000)],
      closed: true,
    });
    const [table] = c.run('itemTemplate.create', { definition: SHELF_TABLE });
    const place = (x: number, y: number, params?: Record<string, number>) =>
      c.run('item.place', {
        template: table,
        storeyId: c.storeyId,
        point: vec(x, y),
        ...(params && { params }),
      });
    place(1500, 1500);
    place(4200, 1500, { šířka: 1600 });
    place(1500, 3000, { šířka: 900, police: 0 });
    const type = Object.values(c.model.itemTypes).find(
      (t) => 'custom' in t.source && t.source.custom === table,
    );
    const [oak, steel] = c.run('material.load', { keys: ['ltd-oak', 'steel-painted'] });
    c.run('itemType.update', { typeId: type?.id, materials: { top: oak, frame: steel } });
  },
};
