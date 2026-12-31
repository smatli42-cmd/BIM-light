// Testovací scéna – Skrýt čáru (docs/STAV-skryt-caru.md, vzor Linework v Revitu): dům o dvou podlažích, na pohledu ruší
// čára mezi stěnami podlaží, v řezu čáry mezi deskou a stěnami. Míry jsou vymyšlené.
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Sample, SampleContext } from './types.ts';

const [W, D] = [8000, 6000];
const STOREY = 3000;

/** Výkres s pohledem, kde je čára skrytá, a s pohledem, kde zůstala. */
function sheet(c: SampleContext, sources: readonly Id[]) {
  const [folderId] = c.run('sheetFolder.create', { name: 'Pohledy', prefix: 'D.1' });
  const [sheetId] = c.run('sheet.create', {
    ...{ folderId, name: 'Pohledy – skrytá čára', format: { key: 'A3', landscape: true } },
  });
  sources.forEach((id, i) =>
    c.run('sheet.place', { sheetId, source: { kind: 'section', id }, at: vec(115 + i * 190, 190) }),
  );
}

/** Obvodové stěny podlaží a příčka; vrátí jižní stěnu. */
function floor(c: SampleContext, storeyId: Id): Id {
  const walls = c.run('wall.rectangle', {
    ...{ storeyId, typeId: c.type('Zdivo 300'), a: vec(0, 0), b: vec(W, D) },
  });
  c.run('wall.create', {
    ...{ storeyId, typeId: c.type('Příčka 125'), autoConnect: true },
    path: { kind: 'line', start: vec(5000, 0), end: vec(5000, D) },
  });
  const south = walls.find((id) => {
    const w = c.model.elements[id];
    return w?.category === 'wall' && Math.abs(w.path.start.y) < 1 && Math.abs(w.path.end.y) < 1;
  });
  for (const x of [2000, 6500])
    c.run('window.place', { wallId: south, template: 'okno-1k', center: vec(x, 0), sill: 900 });
  return south ?? '';
}

export const HIDE_LINE_SCENE: Sample = {
  key: 'skryt-caru',
  title: 'Skrýt čáru – jen v jednom výkresu',
  kind: 'scena',
  date: '2026-12-31',
  description:
    'Dům o dvou podlažích. Na pohledu Jižní je čára mezi podlažími skrytá, na pohledu Východní zůstala; oba jsou na ' +
    'výkresu „Pohledy – skrytá čára“. Zkus: 1) Obsah → Pohledy → Východní, v liště Skrýt čáru a klik na čáru mezi podlažími. ' +
    '2) Se Shiftem zmizí jen kus mezi průsečíky, v info boxu jde vybrat i kus mezi dvěma body. 3) Štítek „Skryté čáry“ ' +
    'vpravo dole je ukáže čárkovaně a vrátí po jedné i všechny. 4) Posuň stěnu – skrytí jde s ní.',
  build(c) {
    floor(c, c.storeyId);
    c.run('slab.create', {
      ...{ storeyId: c.storeyId, typeId: c.slabType('ŽB strop 250'), topOffset: STOREY },
      rect: { a: vec(-300, -300), b: vec(W + 300, D + 300) },
    });
    const [upper = ''] = c.run('storey.create', { name: '2.NP', elevation: STOREY, height: STOREY });
    floor(c, upper);
    const styleId = Object.values(c.model.display.styles).find((s) => s.name === 'Projekt')?.id;
    const elevation = (name: string) =>
      Object.values(c.model.sections).find((x) => x.name === name)?.id ?? '';
    const [front, side] = [elevation('Jižní'), elevation('Východní')];
    // Čára mezi podlažími: hrana stropní desky v líci stěn obou podlaží (vodorovná čára ve výšce 3 000).
    c.run('view.hideLine', { viewId: front, at: vec(7000, STOREY) });
    c.run('section.create', {
      ...{ start: vec(2000, -1500), end: vec(2000, D + 1500), styleId, name: 'Řez A' },
    });
    sheet(c, [front, side]);
  },
};
