// Testovací scény – tvary stěny podle Archicadu (úkol uživatele 2026-12-01, STAV-steny-tvar): lichoběžníková
// stěna (klín v rohu s oknem, T na šikmý líc, zateplená stěna s proměnným jádrem). Jen příkazy.
import { vec } from '../geometry/index.ts';
import type { Sample, SampleContext } from './types.ts';

const style = (c: SampleContext, name: string) =>
  Object.values(c.model.display.styles).find((s) => s.name === name)?.id ?? '';

export const WALL_TAPER_SCENE: Sample = {
  key: 'stena-lichobeznik',
  title: 'Lichoběžníková stěna',
  kind: 'scena',
  date: '2026-12-01',
  description:
    'Místnost 6 × 4 m ve stylu Projekt. Dole klín ze Zdiva 300: tloušťka 450 vpravo → 300 vlevo, napojený ' +
    'v rozích, s oknem; zvenku na šikmý líc dosedá zídka (T). Nahoře zateplená stěna 465 → 615 (mění se jen ' +
    'zdivo, izolace a omítka drží tloušťku). Zkus: vyber klín – v info boxu Geometrie stěny tloušťky na ' +
    'začátku a na konci, kosočtverečné úchyty na rozích šikmého líce táhni, „Rovná“ lichoběžník zruší. ' +
    'Nástroj Stěna › metoda Lichoběžníková nakreslí nový klín. Podívej se na řez, 3D a výkaz stěn.',
  build(c) {
    c.run('view.setStyle', { viewId: c.viewId, styleId: style(c, 'Projekt') });
    const wedge = c.line(vec(6000, 0), vec(0, 0), { thicknessStart: 450, thicknessEnd: 300 });
    c.line(vec(0, 0), vec(0, 4000));
    c.line(vec(0, 4000), vec(6000, 4000), {
      typeId: c.type('Obvodová zateplená 465'),
      thicknessStart: 465,
      thicknessEnd: 615,
    });
    c.line(vec(6000, 4000), vec(6000, 0));
    c.run('window.place', { wallId: wedge, template: 'okno-1k', center: vec(3000, 0), sill: 900 });
    c.line(vec(4500, -2500), vec(4500, 0), {
      typeId: c.type('Příčka 150'),
      connections: [{ end: 'end', wallId: wedge, at: 'ATPATH' }],
    });
  },
};
