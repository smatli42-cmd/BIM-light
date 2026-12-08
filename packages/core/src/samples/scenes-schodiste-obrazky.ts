// Vzorové schodiště pro obrázky voleb v Editoru typů (požadavek uživatele 2026-12-09, Archicad – náhled u každé
// volby): rovné s mezipodestou z 1.NP do 2.NP mezi podlahami se skladbou (dole ŽB základová deska + dřevěná
// podlaha 120, nahoře ŽB strop + dřevěná podlaha 120) a zábradlím vpravo. Obrázky (type-picture/) do něj vloží
// upravovaný typ a nakreslí řez nebo půdorys jádrem; ukázka zároveň slouží uživateli. Jen příkazy z registru.
import { vec } from '../geometry/index.ts';
import type { Sample, SampleContext } from './types.ts';

/** Poloha a rozměry vzoru – obrázky z nich počítají řezy a výřezy. */
export const PICTURE_STAIR = { origin: vec(1000, 1000), width: 1000, height: 3000, floor: 120 } as const;

function floors(c: SampleContext): void {
  const area = { a: vec(-1500, -200), b: vec(9500, 2200) };
  const slab = (storeyId: string, name: string, topOffset: number) =>
    c.run('slab.create', { storeyId, typeId: c.slabType(name), rect: area, topOffset });
  const { height, floor } = PICTURE_STAIR;
  const [upper = ''] = c.run('storey.create', { name: '2.NP', elevation: height, height: 3000 });
  c.run('storey.update', { storeyId: c.storeyId, height });
  slab(c.storeyId, 'ŽB základová deska 300', -floor);
  slab(c.storeyId, 'Podlaha dřevěná 120', 0);
  slab(upper, 'ŽB strop 250', -floor);
  slab(upper, 'Podlaha dřevěná 120', 0);
}

export const STAIR_PICTURE_SCENE: Sample = {
  key: 'schodiste-obrazky-typu',
  title: 'Schodiště – obrázky voleb v Editoru typů (co která volba dělá)',
  kind: 'scena',
  date: '2026-12-09',
  description:
    'Rovné schodiště s mezipodestou mezi podlahami se skladbou (dřevěná podlaha 120 na ŽB deskách), skladba ' +
    '„ŽB deska s obkladem“, zábradlí vpravo. Na tomto vzoru kreslí program obrázky u voleb typu. Zkus: ' +
    '1) Vyber schodiště › Typ › Správce typů… (Editor typů › Schodiště): u každé volby je vpravo obrázek – řez ' +
    'pro tloušťky a zakončení, půdorys pro zobrazení; to, co volba mění, je barevně. 2) Změň Zakončení dole › Tvar ' +
    'na ozub nebo do líce – obrázek řezu u nástupu se hned překreslí. 3) Najeď na obrázek – bublina jednou větou ' +
    'řekne, co volba dělá. 4) Záložka Zábradlí: kotvení shora / z boku, výplň, zakončení madla – obrázky taky.',
  build(c) {
    floors(c);
    const [stairId] = c.run('stair.createPreset', {
      storeyId: c.storeyId,
      shape: 'straight-landing',
      origin: PICTURE_STAIR.origin,
      direction: 0,
      width: PICTURE_STAIR.width,
      railings: 'right',
    });
    c.run('stair.setAssembly', {
      stairId,
      from: 'zb-deska-obklad',
      parts: [{ part: 'body', foot: { auto: true, length: 200 }, head: { auto: true, length: 150 } }],
    });
    c.run('view.setDetail', { viewId: c.viewId, detail: 'fine' });
  },
};
