// Testovací scéna – věnec na zdi (navrh-podkrovi-detaily.md 5). Vlevo přízemí 10 × 6 m přes líc zdiva 300 s oknem, které
// do věnce zasahuje; vpravo domek s nadezdívkou a krovem, věnec 200 drží pod pozednicí. Vymyšlené míry.
import { vec } from '../geometry/index.ts';
import { atticHouse } from './scenes-zed-pozednice.ts';
import type { Sample } from './types.ts';

export const RING_BEAM: Sample = {
  key: 'venec',
  title: 'Věnec na zdi: nahoře ve zdi a pod pozednicí',
  kind: 'scena',
  date: '2027-01-01',
  description:
    'Vlevo zdi 2750 s věncem 250: dohromady 30,8 m a o otvor méně než 2,31 m³ (Obsah → Výkazy → Věnce). Okno v dolní ' +
    'zdi sahá 100 mm do věnce a Kontrola na to upozorní. Vpravo nadezdívka s věncem 200 pod pozednicí, v půdorysu je ' +
    'vidět, protože jím řez půdorysu prochází. Řez A: zeď s věncem nahoře, řez B: věnec pod pozednicí. Zkus: vyber zeď ' +
    '→ Vlastnosti → Věnec, změň výšku zdi a věnec se posune s ní. Přidej &3d.',
  build(c) {
    const height = { baseStoreyId: c.storeyId, baseOffset: 0, top: { kind: 'height', value: 2750 } };
    const walls = c.run('wall.chain', {
      ...{ storeyId: c.storeyId, typeId: c.type('Zdivo 300'), closed: true, height },
      points: [vec(0, 0), vec(0, 5400), vec(9400, 5400), vec(9400, 0)],
    });
    const low = walls.at(-1) as string;
    c.run('opening.create', {
      ...{ wallId: low, kind: 'through', offset: 2000, width: 1500, sill: 1000, height: 1600 },
    });
    c.run('wall.setRingBeam', { wallIds: walls });
    const attic = atticHouse(c, 13000, 'Obvodová zateplená 465', 315);
    c.run('wall.setRingBeam', { wallIds: attic, height: 200 });
    c.run('schedule.create', { name: 'Věnce', source: 'ring-beams' });
    const styleId = Object.values(c.model.display.styles).find((s) => s.name === 'Projekt')?.id;
    c.run('section.create', { start: vec(-1000, 2700), end: vec(10400, 2700), styleId });
    c.run('section.create', { start: vec(11300, 3800), end: vec(21700, 3800), styleId });
  },
};
