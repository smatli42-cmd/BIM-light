// Testovací scéna panelu vlastností trámů (maketa docs/maketa-panel-tramu.md, varianta A): všech 12 prvků krovu
// na dvou vymyšlených domcích – stojatá stolice (sedlová střecha, stávající krov) a L s nárožím a úžlabím; k tomu
// ruční výměna, vazný trám jako obecný trám, jeden pásek upravený ručně (zamčený) a trám daleko od podlaží.
import { vec, type Vec2 } from '../geometry/index.ts';
import type { Beam, BeamRole } from '../beam/types.ts';
import type { Sample, SampleContext } from './types.ts';

const KNEE = 900;

const beams = (c: SampleContext, role: BeamRole) =>
  Object.values(c.model.elements).filter((e): e is Beam => e.category === 'beam' && e.role === role);

/** Domek s nadezdívkou, střechou po obrysu a krovem z generátoru. */
function house(c: SampleContext, points: Vec2[], shape: string, frame: Record<string, unknown>) {
  const wallIds = c.run('wall.chain', {
    storeyId: c.storeyId,
    typeId: c.type('Zdivo 300'),
    points,
    closed: true,
    height: { baseStoreyId: c.storeyId, baseOffset: 0, top: { kind: 'height', value: KNEE } },
  });
  const typeId = Object.values(c.model.roofTypes).find((t) => t.mark === 'R1')?.id ?? '';
  const [roofId] = c.run('roof.create', {
    storeyId: c.storeyId,
    typeId,
    outline: points,
    shape,
    slope: 40,
    overhang: 500,
    refOffset: KNEE,
  });
  if (!roofId) return;
  c.run('wall.attachRoof', { wallIds, roofId });
  c.run('roofFrame.create', { roofId, ...frame });
}

/** Výměna mezi druhou a třetí krokví jižní roviny (místo pro střešní okno). */
function trimmer(c: SampleContext) {
  const row = beams(c, 'rafter')
    .filter((b) => b.start.x < 10500 && b.end.y > b.start.y)
    .sort((a, b) => a.start.x - b.start.x);
  const [, a, b] = row;
  if (a && b) c.run('beam.trimmer', { rafterIds: [a.id, b.id], at: vec(a.start.x, 1600) });
}

/** Vazba nakreslená ručně mezi domky: dvě krokve a párová kleština s uloženou výškou (sekce Kleštiny). */
function handTruss(c: SampleContext) {
  const rafter = (y: number) =>
    c.run('beam.create', {
      storeyId: c.storeyId,
      role: 'rafter',
      start: { x: 12000, y, z: 900 },
      end: { x: 12000, y: 3500, z: 4400 },
      vAlign: 'bottom',
    })[0] as string;
  c.run('beam.collarPair', { rafterIds: [rafter(0), rafter(7000)], z: 2900 });
}

export const PANEL_TRAMU: Sample = {
  key: 'panel-tramu',
  title: 'Panel vlastností trámů – všech 12 prvků krovu s obrázky',
  kind: 'scena',
  date: '2026-12-22',
  description:
    'Dva domky s krovem, ve kterých je každý z 12 prvků krovu. Otevři s ?flags=panel-tramu. Zkus: 1) klikni na ' +
    'krokev – nahoře obrázek prvku v krovu, pod ním sekce; najeď na pole (Začátek A, Natočení…) a míra se na ' +
    'obrázku zvýrazní oranžově. 2) Zakončení → klik na dlaždici: nabídka zakončení s obrázky. 3) Zarovnání a ' +
    'natočení → klik na jeden z devíti bodů průřezu nastaví osu. 4) Pásek s modrým zámečkem je upravený ručně: ' +
    '„Vrátit generátoru“; kleštiny vazby mezi domky mají výšku osy. 5) Vyber víc trámů – dlaždice s počty zúží výběr. 6) Nástroj Trám (J): dlaždice prvků ' +
    'a metody umístění. 7) Trám nad domkem vpravo leží daleko od podlaží – panel na to upozorní.',
  build(c) {
    const rect = [vec(0, 0), vec(10000, 0), vec(10000, 8000), vec(0, 8000)];
    house(c, rect, 'gable', { preset: 'standing2', trussSpacing: 3500, status: 'existing' });
    const L = [
      vec(14000, 0),
      vec(24000, 0),
      vec(24000, 10000),
      vec(20000, 10000),
      vec(20000, 6000),
      vec(14000, 6000),
    ];
    house(c, L, 'hip', { collars: false });
    trimmer(c);
    handTruss(c);
    const line = (y: number, z: number, x0: number, x1: number) =>
      c.run('beam.create', {
        storeyId: c.storeyId,
        role: 'beam',
        start: { x: x0, y, z },
        end: { x: x1, y, z },
      });
    line(-2500, 200, 0, 5000);
    line(-2500, 5200, 14000, 19000);
    const [brace] = beams(c, 'brace');
    if (brace) c.run('beam.setBrace', { beamIds: [brace.id], footHeight: 1500, angle: 50 });
    const post = beams(c, 'post')[0];
    const x = (post?.start.x ?? 3333) + 20;
    c.run('section.create', { start: vec(x, -1500), end: vec(x, 9500), name: 'Řez A' });
  },
};
