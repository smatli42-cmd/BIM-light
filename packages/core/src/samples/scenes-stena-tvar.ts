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

const box = (x0: number, y0: number, x1: number, y1: number) => ({
  points: [vec(x0, y0), vec(x1, y0), vec(x1, y1), vec(x0, y1)],
  bulges: [0, 0, 0, 0],
  closed: true,
});

export const WALL_OUTLINE_SCENE: Sample = {
  key: 'stena-obrys',
  title: 'Stěna z obrysu',
  kind: 'scena',
  date: '2026-12-01',
  description:
    'Místnost 6 × 4 m ve stylu Projekt. Vlevo nahoře stěna převedená z 2D čáry (obdélník s obloukem), vpravo ' +
    'ŽB pilíř z obrysu přes zdivo (železobeton má vyšší prioritu – zdivo ustoupí), dole kruhový sloup z 2D ' +
    'kružnice. Vpravo dole 2D čáry čekají na kouzelnou hůlku. Zkus: nástroj Stěna › Kouzelná hůlka a klik do ' +
    'obdélníku vpravo dole; metoda Z obrysu (klikej body, M = oblouk, klik na první bod uzavře); vyber 2D čáru ' +
    '› Převést na stěnu; vybranou stěnu z obrysu uprav tažením uzlů. Podívej se na řez, 3D a výkaz.',
  build(c) {
    c.run('view.setStyle', { viewId: c.viewId, styleId: style(c, 'Projekt') });
    c.run('wall.rectangle', {
      storeyId: c.storeyId,
      typeId: c.type('Zdivo 300'),
      a: vec(0, 0),
      b: vec(6000, 4000),
    });
    const rc = c.type('ŽB stěna 200');
    const st = { storeyId: c.storeyId };
    const [d] = c.run('draft.create', {
      ...st,
      shape: {
        kind: 'polyline',
        path: {
          points: [vec(500, 2500), vec(2000, 2500), vec(2000, 3600), vec(500, 3600)],
          bulges: [0, 0.4, 0, 0],
          closed: true,
        },
      },
    });
    c.run('wall.fromDraft', { draftId: d, typeId: rc, deleteDraft: true });
    const { points, bulges } = box(5600, 1500, 6600, 2200);
    c.run('wall.fromOutline', { ...st, typeId: rc, outline: { points, bulges } });
    const [k] = c.run('draft.create', {
      ...st,
      shape: { kind: 'circle', center: vec(2500, 1000), radius: 250 },
    });
    c.run('wall.fromDraft', { draftId: k, typeId: rc });
    c.run('draft.create', { ...st, shape: { kind: 'polyline', path: box(3800, 600, 5000, 1400) } });
  },
};
