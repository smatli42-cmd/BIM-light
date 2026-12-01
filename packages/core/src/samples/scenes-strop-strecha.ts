// Testovací scéna – strop podkroví napojený na sedlovou střechu (pokyn uživatele 2026-12-01, vzor Archicad):
// 2.NP (podkroví) se sedlovou střechou 45° 10 × 8 m a stropem podkroví S1 (krokve s izolací) +2,200 nad
// podlahou; strop je nakreslený užší, napojení (slab.joinRoof) ho prodlouží ke střeše na obě roviny.
// Otvor pro půdní schody ve stropu (3D, řez, výkaz, IFC). Popisy skladby v řezu: střecha pod stropem (celá skladba R1), nad stropem (jen krytina a podklad), strop.
import { roofCross } from '../composition-tag/roof.ts';
import { vec } from '../geometry/index.ts';
import type { Id } from '../ids/index.ts';
import type { Sample, SampleContext } from './types.ts';

/** Popis skladby střechy v místě y (řez vede po x = 5000 od y = −1500, tedy u = y + 1500). */
function roofTag(c: SampleContext, sectionId: Id, roofId: Id, y: number, bendBy: number) {
  const s = c.model.sections[sectionId];
  const r = s ? roofCross(c.model, s, roofId, y + 1500) : null;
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
    points: [bend, vec(-3000, bend.y)],
    side: 'left',
    align: 'right',
  });
}

export const CEILING_ROOF_SCENE: Sample = {
  key: 'strop-strecha',
  title: 'Strop podkroví napojený na sedlovou střechu (společné vrstvy, nad stropem jen krytina)',
  kind: 'scena',
  date: '2026-12-01',
  description:
    'Sedlová střecha R1 a strop podkroví S1 (SDK, parozábrana, krokve s izolací) napojený na obě roviny, ' +
    'v něm otvor pro půdní schody 1200 × 700. ' +
    'Zkus: 1) Obsah → Řezy → Řez podkrovím: izolace a SDK stropu plynule přejdou do střechy bez čáry, nad ' +
    'stropem k hřebeni pokračují jen pojistná hydroizolace, latě a krytina; popis nad stropem ukáže jen tyto ' +
    'vrstvy. 2) Přidej &3d: totéž ve 3D. 3) Přepni půdorys na 2.NP, najeď na strop, Tab na kandidáta ' +
    '„Strop“ (leží pod střechou) a klik → info box › Napojení na střechu: Zrušit a znovu Napojit; nebo ' +
    'nástroj Spojit prvky (E): klik na strop, pak na střechu. 4) Změň výšku stropu – napojení se přepočítá.',
  build(c) {
    const [storeyId] = c.run('storey.create', { name: '2.NP', elevation: 3000, height: 2600 });
    const upper = storeyId ?? c.storeyId;
    const roofTypeId = Object.values(c.model.roofTypes).find((t) => t.mark === 'R1')?.id ?? '';
    const [roofId] = c.run('roof.create', {
      storeyId: upper,
      typeId: roofTypeId,
      rect: { a: vec(0, 0), b: vec(10000, 8000) },
      shape: 'gable',
      slope: 45,
      refOffset: 0,
    });
    const typeId = Object.values(c.model.slabTypes).find((t) => t.slabFunction === 'ceiling')?.id ?? '';
    const [slabId] = c.run('slab.create', {
      storeyId: upper,
      typeId,
      rect: { a: vec(0, 3000), b: vec(10000, 5000) },
      topOffset: 2200,
    });
    if (!roofId || !slabId) return;
    c.run('slab.joinRoof', { slabId, roofId });
    // Otvor pro půdní schody 1200 × 700 (řez podkrovím jím prochází).
    c.run('slabOpening.create', {
      storeyId: upper,
      rect: { a: vec(4400, 4200), b: vec(5600, 4900) },
      slabIds: [slabId],
    });
    const styleId = Object.values(c.model.display.styles).find((s) => s.name === 'Projekt')?.id;
    const [sectionId] = c.run('section.create', {
      start: vec(5000, -1500),
      end: vec(5000, 9500),
      styleId,
      name: 'Řez podkrovím',
    });
    if (!sectionId) return;
    // Pod stropem celá skladba R1, nad stropem jen krytina a podklad (texty nad sebou, nepřekrývají se).
    roofTag(c, sectionId, roofId, 600, 500);
    roofTag(c, sectionId, roofId, 3300, 1500);
    c.run('compositionTag.create', {
      sectionId,
      elementId: slabId,
      at: vec(5500, 5100),
      points: [vec(5500, 3300), vec(4200, 3300)],
    });
  },
};
