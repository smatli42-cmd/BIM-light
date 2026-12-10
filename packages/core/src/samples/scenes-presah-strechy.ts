// Testovací scéna – přesah střechy jen z části skladby (pokyn uživatele 2026-12-01, návrh P1 + P2): přízemní
// dům 10 × 6 m z obvodových zdí 465 se sedlovou střechou R1 40° podle obrysu budovy (referenční čára =
// vnější líc nosného zdiva), přesah okapu i štítu 600, zdi připojené ke střeše, krov z generátoru.
// Řez napříč (okapy) a podél (štíty), popisy skladby nad domem a v přesahu.
import { roofCross } from '../composition-tag/roof.ts';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Sample, SampleContext } from './types.ts';

/** Popis skladby střechy v místě u řezu (kolmo ke střeše o `bendBy`, pak vodorovně vlevo). */
function roofTag(c: SampleContext, sectionId: Id, roofId: Id, u: number, bendBy: number) {
  const s = c.model.sections[sectionId];
  const r = s ? roofCross(c.model, s, roofId, u) : null;
  if (!r) return;
  const at = {
    x: r.bottom.x + (r.normal.x * r.thickness) / 2,
    y: r.bottom.y + (r.normal.y * r.thickness) / 2,
  };
  const bend = { x: at.x + r.normal.x * bendBy, y: at.y + r.normal.y * bendBy };
  c.run('compositionTag.create', {
    sectionId,
    elementId: roofId,
    at,
    points: [bend, vec(-4500, bend.y)],
    side: 'left',
    align: 'right',
  });
}

export const ROOF_OVERHANG_SCENE: Sample = {
  key: 'presah-strechy',
  title: 'Přesah střechy jen z části skladby (okap a štít, podbití)',
  kind: 'scena',
  date: '2026-12-01',
  description:
    'Sedlová střecha R1 nad domem z obvodových zdí: izolace, parozábrana a SDK končí v líci zdiva, do přesahu ' +
    'okapu i štítu jdou jen pojistná hydroizolace, kontralatě, latě a krytina, zespodu podbití z prken ' +
    '20 mm. Zkus: 1) Obsah → Řezy → Řez okapy a Řez štíty: popis skladby v přesahu ukáže jen zbylé vrstvy. ' +
    '2) Přidej &3d: podbití a čelo přesahu ve 3D. 3) Editor typů › Střechy › R1: u vrstvy V přesahu ' +
    'pokračuje / končí u stěny, Podbití okapu vodorovně, odsazení hranice přesahu.',
  build(c) {
    const typeId = c.type('Obvodová zateplená 465');
    const wallIds = c.run('wall.chain', {
      storeyId: c.storeyId,
      typeId,
      points: [vec(0, 0), vec(10000, 0), vec(10000, 6000), vec(0, 6000)],
      closed: true,
    });
    const roofType = Object.values(c.model.roofTypes).find((t) => t.mark === 'R1')?.id ?? '';
    // Podbití se zapíná u typu (nový typ ho nemá, fronta-pripominek PR1209-2).
    c.run('roofType.setOverhang', { typeId: roofType, eave: {}, gable: {} });
    const [roofId] = c.run('roof.create', {
      storeyId: c.storeyId,
      typeId: roofType,
      fromWalls: { point: vec(5000, 3000) },
      shape: 'gable',
      slope: 40,
      overhang: 600,
    });
    if (!roofId) return;
    c.run('wall.attachRoof', { wallIds, roofId });
    c.run('roofFrame.create', { roofId });
    const styleId = Object.values(c.model.display.styles).find((s) => s.name === 'Projekt')?.id;
    const [across] = c.run('section.create', {
      start: vec(5000, -2500),
      end: vec(5000, 8500),
      styleId,
      name: 'Řez okapy',
    });
    c.run('section.create', { start: vec(-2500, 2000), end: vec(12500, 2000), styleId, name: 'Řez štíty' });
    if (!across) return;
    // u = y + 2500: v přesahu okapu (y −400) a nad domem (y 1500).
    roofTag(c, across, roofId, 2100, 600);
    roofTag(c, across, roofId, 4000, 3200);
  },
};
