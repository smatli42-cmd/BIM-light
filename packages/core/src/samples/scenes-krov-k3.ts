// Testovací scéna K3 – ruční kreslení krovu v řezu (zadání koordinátora 2026-11-29): stojatá stolice
// nakreslená příkazy jako nástrojem Trám v okně řezu – vaznice průřezem, sloupky tažené od stropu ke spodnímu
// líci vaznice (automaticky připojené), pásky klikem na sloupek a vaznici, kóty, vazba seskupená a
// zkopírovaná propojeně 6× po 4200 mm; vedle ocelový průvlak IPE a sloupek z jeklu, výměna mezi krokvemi.
import { vec } from '../geometry/index.ts';
import type { Sample, SampleContext } from './types.ts';

const STEP = 4200;
const POSTS = [2400, 5600];

/** Jedna vazba v rovině řezu A (y = 2100): 2 vaznice, 2 sloupky, 4 pásky; vrací id prvků. */
function vazba(c: SampleContext, sectionId: string): string[] {
  const inSec = (p: Record<string, unknown>) =>
    c.run('beam.inSection', { sectionId, storeyId: c.storeyId, status: 'existing', ...p });
  return POSTS.flatMap((u) => {
    const [purlin] = inSec({ a: { u, z: 2600 }, role: 'purlin', vAlign: 'top', length: STEP });
    const [post] = inSec({ a: { u, z: 0 }, b: { u, z: 2400 }, role: 'post' });
    const braces = [1, -1].flatMap((side) =>
      c.run('beam.brace', { postId: post, purlinId: purlin, side, status: 'existing' }),
    );
    return [purlin as string, post as string, ...braces];
  });
}

function steelAndTrimmer(c: SampleContext) {
  // Ocelový průvlak IPE 200 a sloupek z jeklu 100/100/5 (profil v řezu vyčerněný, ve 3D tvar I).
  c.run('beam.create', {
    storeyId: c.storeyId,
    typeId: 'beam-type-ipe-200',
    start: { x: 11000, y: 0, z: 2600 },
    end: { x: 11000, y: 6000, z: 2600 },
    vAlign: 'top',
  });
  c.run('beam.create', {
    storeyId: c.storeyId,
    typeId: 'beam-type-rhs-100-5',
    role: 'post',
    start: { x: 11000, y: 3000, z: 0 },
    end: { x: 11000, y: 3000, z: 2400 },
    autoJoin: true,
  });
  // Dvě krokve a výměna mezi nimi (klik na krokev a sousední krokev v půdorysu).
  const rafter = (y: number) =>
    c.run('beam.create', {
      storeyId: c.storeyId,
      role: 'rafter',
      start: { x: 13000, y, z: 0 },
      end: { x: 16000, y, z: 3000 },
      vAlign: 'bottom',
    })[0] as string;
  const [a, b] = [rafter(0), rafter(1000)];
  c.run('beam.trimmer', { rafterIds: [a, b], at: vec(14500, 0) });
}

export const KROV_STOLICE: Sample = {
  key: 'krov-stolice',
  title: 'K3 – stojatá stolice v řezu: vaznice, sloupek, pásek, kóty, vazba 6× po 4200',
  kind: 'scena',
  date: '2026-11-29',
  description:
    'Strop a Řez A (Obsah → Projekt → Řezy). Vazba (2 vaznice průřezem, sloupky tažené od stropu ke spodnímu ' +
    'líci vaznice, pásky) je propojená skupina „Vazba V1“ zkopírovaná 6× po 4200 mm. Zkus: v řezu vyber ' +
    'vaznici (Tab), zvedni ji šipkou nebo v info boxu (výška) – sloupky i pásky se protáhnou ve všech 7 ' +
    'vazbách, kóty se přepočítají. Nástroj Trám (J) v okně řezu: nahoře schéma krovu – klik na Sloupek / ' +
    'Vaznici přepne roli; vaznice = klik (průřez kolmo k řezu, délka v info boxu), sloupek tažením od stropu ' +
    'k vaznici (připojí se k oběma), pásek metodou „pásek mezi sloupkem a vaznicí“ (klik sloupek, klik ' +
    'vaznice); v půdorysu zašedlé metody řezu a naopak. Přichycení v řezu ukáže „průsečík os“, „konec ' +
    'osy“, „osa trámu“. Kóta (K) na hranu nebo osu trámu v půdorysu i v řezu drží při posunu. Vpravo ' +
    'ocelový průvlak IPE 200 se sloupkem z jeklu (Editor typů → Trámy: tvar profilu) a výměna mezi krokvemi.',
  build(c) {
    const slabType = c.slabType('ŽB strop 250');
    const rect = { a: vec(-300, -300), b: vec(8300, STEP * 7 + 300) };
    c.run('slab.create', { storeyId: c.storeyId, typeId: slabType, rect, topOffset: 0 });
    const [sec] = c.run('section.create', {
      start: vec(0, STEP / 2),
      end: vec(8000, STEP / 2),
      name: 'Řez A',
    });
    const members = vazba(c, sec as string);
    const [purlinL, , , , purlinR] = members;
    const postL = members[1] as string;
    const postR = members[5] as string;
    c.run('sectionDim.create', {
      sectionId: sec,
      a: { kind: 'side', elementId: postL, side: 'axis' },
      b: { kind: 'side', elementId: postR, side: 'axis' },
      offset: -600,
    });
    c.run('levelDim.create', {
      sectionId: sec,
      ref: { kind: 'edge', elementId: purlinL, edge: 'top' },
      at: 1200,
    });
    c.run('dimension.create', {
      viewId: c.viewId,
      kind: 'linear',
      refs: [
        { outline: 'beam', ownerId: purlinL, edge: 4 },
        { outline: 'beam', ownerId: purlinR, edge: 4 },
      ],
      offset: -800,
    });
    const [groupId] = c.run('group.create', { memberIds: members, name: 'Vazba V1' });
    c.run('group.copy', { groupId, vector: { x: 0, y: STEP }, count: 6, linked: true });
    steelAndTrimmer(c);
  },
};
