// Testovací scéna generátoru krovu (S4b): tři vymyšlené domky s nadezdívkou – sedlová střecha se stávajícím
// krovem (stav existing, kleštiny), valbová (nárožní krokve, námětky; jedna krokev ručně posunutá = zamčená)
// a L s úžlabím (úžlabní krokev, námětky od úžlabí). Střechy jsou ve 3D vidět (hlášení uživatele
// 2026-11-28); krov bez střechy ukazuje scéna krov-skryti.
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
    '„Vrátit generátoru“. U střechy bez krovu je „Vytvořit krov…“. Přidej &3d; krov bez střechy ukáže ' +
    'oko u vrstvy Střechy v panelu Vrstvy (3D). Zdi pod okapem končí pod pozednicí, štíty jdou pod střechu.',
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
  },
};

/** Hlášení uživatele 2026-11-28: střecha ve 3D, pozednice na koruně zdi, odpojení vršku od střechy. */
export const ROOF_WALLPLATE: Sample = {
  key: 'strechy-pozednice',
  title: 'Střecha ve 3D, pozednice na koruně zdi, odpojení vršku stěny od střechy',
  kind: 'scena',
  date: '2026-11-28',
  description:
    'Domek s nadezdívkou 900, sedlová střecha 40° a krov z generátoru; všechny zdi mají vršek ke střeše. ' +
    'Okapové zdi končí pod pozednicí v celé tloušťce (pozednice leží na koruně zdi), štítové zdi jdou pod ' +
    'střechu mezi krokve. Zkus: Obsah → Projekt → Řezy → Řez A (napříč domem) – koruna zdi pod pozednicí; ' +
    'přidej &3d – střecha je vidět. Vyber štítovou zeď → Výška a úroveň: Vršek ukazuje „Ke střeše“; zvol ' +
    '„Nespojeno (pevná výška)“ nebo „Odpojit od střechy“ – zeď spadne na 900 ve 3D i v řezu; Ctrl+Z vrátí.',
  build(c) {
    house(c, [vec(0, 0), vec(10000, 0), vec(10000, 8000), vec(0, 8000)], 'gable', { collarHeight: 2600 });
    const styleId = Object.values(c.model.display.styles).find((s) => s.name === 'Projekt')?.id;
    c.run('section.create', { start: vec(5000, -2000), end: vec(5000, 10000), styleId });
  },
};
