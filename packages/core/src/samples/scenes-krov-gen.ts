// Testovací scéna generátoru krovu (S4b): tři vymyšlené domky s nadezdívkou – sedlová střecha se stávajícím
// krovem (stav existing, kleštiny), valbová (nárožní krokve, námětky; jedna krokev ručně posunutá = zamčená)
// a L s úžlabím (úžlabní krokev, námětky od úžlabí). Ve 3D pohledu je vypnutá vrstva Střechy, krov je vidět.
// Jen příkazy z registru (roofFrame.create = totéž co OK v okně průvodce).
import { vec, type Vec2 } from '../geometry/index.ts';
import type { Sample, SampleContext } from './types.ts';

const KNEE = 900;

/** Domek: obvodové zdi s nadezdívkou, střecha po obrysu, zdi pod střechu, krov z generátoru. */
function house(c: SampleContext, points: Vec2[], shape: string, frame: Record<string, unknown>): string {
  const typeId = Object.values(c.model.roofTypes).find((t) => t.mark === 'R1')?.id ?? '';
  const wallIds = c.run('wall.chain', {
    storeyId: c.storeyId,
    typeId: c.type('Zdivo 300'),
    points,
    closed: true,
    height: { baseStoreyId: c.storeyId, baseOffset: 0, top: { kind: 'height', value: KNEE } },
  });
  const [roofId] = c.run('roof.create', {
    storeyId: c.storeyId,
    typeId,
    outline: points,
    shape,
    slope: 40,
    overhang: 500,
    refOffset: KNEE,
  });
  if (!roofId) return '';
  c.run('wall.attachRoof', { wallIds, roofId });
  c.run('roofFrame.create', { roofId, ...frame });
  return roofId;
}

export const KROV_GENERATOR: Sample = {
  key: 'krov-generator',
  title: 'Generátor krovu – průvodce, přepočet, zámek ruční úpravy',
  kind: 'scena',
  date: '2026-11-28',
  description:
    'Tři domky s vygenerovaným krovem: vlevo sedlová střecha se stávajícím krovem (stav Stávající, párové ' +
    'kleštiny), uprostřed valbová (nárožní krokve, námětky; jedna krokev je ručně posunutá – v půdorysu má ' +
    'modrý zámeček), vpravo L s úžlabím. Zkus: klikni na střechu → info box › Krov › „Nastavení krovu…“ (nebo ' +
    'dvojklik na střechu): okno se záložkami Krokve · Kleštiny, vazné trámy · Vaznice · Výměny · Nárožní krokve, ' +
    'uprostřed schéma se zvýrazněnou částí; změň rozteč nebo výšku kleštin a OK (Ctrl+Z vrátí vše najednou). ' +
    'Změň sklon střechy v info boxu – krokve se přepočítají, zamčená zůstane. Klik na zamčenou krokev › ' +
    '„Vrátit generátoru“. U střechy bez krovu je „Vytvořit krov…“. Přidej &3d – střechy jsou ve 3D skryté.',
  build(c) {
    const rect = (x: number, w: number, h: number) => [vec(x, 0), vec(x + w, 0), vec(x + w, h), vec(x, h)];
    house(c, rect(0, 10000, 8000), 'gable', { status: 'existing', collarHeight: 3000 });
    const hip = house(c, rect(13000, 10000, 8000), 'hip', { collars: false });
    const L = [
      vec(26000, 0),
      vec(36000, 0),
      vec(36000, 10000),
      vec(32000, 10000),
      vec(32000, 6000),
      vec(26000, 6000),
    ];
    house(c, L, 'hip', { collars: false });
    const beams = Object.values(c.model.elements).filter(
      (e) =>
        e.category === 'beam' &&
        e.role === 'rafter' &&
        e.generator &&
        c.model.roofFrames[e.generator.generatorId]?.roofId === hip,
    );
    const moved = beams.find((b) => b.category === 'beam' && b.generator?.key === 'r0:4');
    if (moved) c.run('beam.move', { beamIds: [moved.id], vector: { x: 150, y: 0 } });
    const viewId = Object.keys(c.model.views3d)[0] ?? '';
    const layerId = Object.values(c.model.display.layers).find((l) => l.name === 'Střechy')?.id ?? '';
    c.run('view3d.setLayerState', { viewId, layerId, visible: false });
  },
};
