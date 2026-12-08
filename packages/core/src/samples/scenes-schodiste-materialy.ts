// Testovací scéna etapy MS1 (navrh-schodiste-materialy-rez 3.2): schodiště v řezu se spojuje s deskami, podlahou
// a stěnami podle priorit spojování materiálů. Z1 (ŽB deska s dřevěným obkladem) mezi podlahami se skladbou –
// dole ŽB základová deska a anhydrit, nahoře ŽB strop a dřevěná podlaha. Jen příkazy z registru, data vymyšlená.
import { vec, type Vec2 } from '../geometry/index.ts';
import { mapZones, type StairZone } from '../stair/footprint.ts';
import { rect } from './scene-helpers.ts';
import { Z1_ZONES } from './stair-z1.ts';
import type { Sample, SampleContext } from './types.ts';

const at = (zones: readonly StairZone[], d: Vec2) => mapZones(zones, (p) => vec(p.x + d.x, p.y + d.y));

function floors(c: SampleContext): void {
  const area = { a: vec(0, 0), b: vec(6000, 4000) };
  const slab = (storeyId: string, name: string, topOffset: number) =>
    c.run('slab.create', { storeyId, typeId: c.slabType(name), rect: area, topOffset });
  const [upper = ''] = c.run('storey.create', { name: '2.NP', elevation: 3100, height: 3000 });
  slab(c.storeyId, 'ŽB základová deska 300', -150);
  slab(c.storeyId, 'Podlaha anhydrit 150', 0);
  slab(upper, 'ŽB strop 250', -120);
  slab(upper, 'Podlaha dřevěná 120', 0);
}

export const STAIR_MATERIALS_SECTION_SCENE: Sample = {
  key: 'schodiste-materialy-rez',
  title: 'Schodiště MS1 – díly v řezu se spojují s deskou a podlahou podle priorit spojování',
  kind: 'scena',
  date: '2026-12-08',
  description:
    'Dvouramenné schodiště Z1 (ŽB deska s dřevěným obkladem) mezi podlahami se skladbou: dole ŽB základová ' +
    'deska + anhydrit 150, nahoře ŽB strop + dřevěná podlaha 120; těleso dosedá na nosnou desku pod podlahou. ' +
    'Zkus: 1) Otevři „Řez … – schodiště“ a detaily nástupu a výstupu: ŽB těleso schodiště prořízne anhydrit ' +
    'i dřevěnou podlahu (železobeton je v tabulce priorit výš) a se ŽB deskou a stropem splyne bez čáry – dřív se ' +
    'těleso a vrstvy podlahy kreslily přes sebe (dvojitá šrafa). 2) Nastavení › Priority spojování: přesuň úroveň ' +
    '„Anhydritové potěry“ nad „Nosný železobeton“ – v řezu teď anhydrit ořízne těleso; Ctrl+Z vrátí. ' +
    '3) Při stejné úrovni a jiném materiálu ustoupí schodiště desce a stěně (tabulka druhů prvků).',
  build(c) {
    rect(c, 'Zdivo 300', 6000, 4000);
    c.run('storey.update', { storeyId: c.storeyId, height: 3100 });
    floors(c);
    const [stairId = ''] = c.run('stair.create', {
      storeyId: c.storeyId,
      footprint: at(Z1_ZONES as unknown as StairZone[], vec(1200, 900)),
      division: { risers: 18 },
      railings: 'left',
    });
    c.run('stair.setAssembly', {
      stairId,
      from: 'zb-deska-obklad',
      parts: [{ part: 'body', foot: { auto: true }, head: { auto: true } }],
    });
    c.run('view.setDetail', { viewId: c.viewId, detail: 'fine' });
    c.run('stair.section', { stairId });
    c.run('stair.details', { stairId });
  },
};
