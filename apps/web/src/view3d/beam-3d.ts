// Nástroj Trám ve 3D okně (připomínky uživatele 2026-11-29: „pásek je nejpohodlnější zadat ve 3D“ a „ve 3D
// i jiné prvky, u kterých se kliká na prvky krovu“): všechny metody, jejichž vstupem jsou kliky na existující
// prvky – pozednice na zeď, sloupek (klik na místo – na vaznici se bod přichytí k její ose – a na prvek nad
// ním), pásek (sloupek, vaznice; strana podle místa kliku), párová kleština (dvě krokve), výměna (dvě krokve,
// místo prvního kliku), krokev klikem do střechy. Pod kurzorem má přednost prvek, který krok čeká; Tab projde
// ostatní (tab-3d.ts). Stejné příkazy jako v půdorysu.
import type { Id, Vec2 } from '@bim-light/core';
import { beamDefaults, beamTypeOfDefaults } from '../session/beam-defaults.ts';
import {
  beamMethod,
  beamPlaceDefaults,
  BEAM_METHODS,
  type BeamMethod,
} from '../session/beam-place-defaults.ts';
import { memberCommand, preferRoles, type PickedMember } from '../session/member-pick.ts';
import type { Session } from '../session/session.ts';
import type { Hit3D } from './pick-hits.ts';

interface First extends PickedMember {
  readonly method: BeamMethod;
  readonly tool: Session['tool'];
}

const firsts = new WeakMap<Session, First>();

const keepFirst = (s: Session, p: PickedMember) =>
  void firsts.set(s, { ...p, method: beamMethod(s, '3d'), tool: s.tool });

/** První klik; zapomene se, když prvek mezitím zmizel (Zpět / Znovu, smazání – revize 50-2) nebo se změnila
 *  metoda či nástroj. */
function firstOf(s: Session): PickedMember | undefined {
  const first = firsts.get(s);
  const same = first?.method === beamMethod(s, '3d') && first.tool === s.tool;
  if (first && same && s.model.elements[first.id]) return first;
  firsts.delete(s);
  return undefined;
}

const STEP: Partial<Record<BeamMethod, [string, string]>> = {
  wall: ['Ve 3D klikni na zeď – pozednice na její koruně.', ''],
  rafter: ['Ve 3D klikni do šikmé plochy střechy – krokev ve spádnici.', ''],
  post: ['Ve 3D klikni na místo sloupku (na vaznici = pod její osou).', 'Klikni na prvek nad sloupkem.'],
  brace: ['Ve 3D klikni na sloupek.', 'Klikni na vaznici na straně, kam má pásek vést.'],
  collar: ['Ve 3D klikni na krokev.', 'Klikni na protější krokev – kleštiny ve výšce z info boxu.'],
  trimmer: ['Ve 3D klikni na krokev v místě výměny.', 'Klikni na sousední krokev.'],
};

/** Nápověda nástroje Trám, když se pracuje ve 3D okně. */
export function beam3DHint(s: Session): string {
  const step = STEP[beamMethod(s, '3d')];
  if (!step) return 'Ve 3D okně jde nástrojem Trám zadat prvky klikem na jiné prvky (Metoda v info boxu).';
  return `${step[firstOf(s) ? 1 : 0]} Tab = další prvek pod kurzorem, Esc zruší.`;
}

/** Druhy prvků, na které krok metody kliká. */
function kinds(m: BeamMethod, second: boolean): readonly string[] | null {
  if (m === 'wall') return ['wall'];
  if (m === 'rafter') return ['roof'];
  if (m === 'post') return second ? ['beam', 'slab'] : null;
  return ['beam'];
}

/** Prvky pod kurzorem v pořadí přednosti kroku metody. */
export function candidates3D(s: Session, hits: readonly Hit3D[]): Id[] {
  const m = beamMethod(s, '3d');
  const k = kinds(m, !!firstOf(s));
  const ids = [...new Set(hits.map((h) => h.id))].filter(
    (id) => !k || k.includes(s.model.elements[id]?.category ?? ''),
  );
  return preferRoles(s.model, ids, m, !!firstOf(s));
}

/** Bod sloupku: na trámu promítnutý na jeho osu v půdorysu, jinak bod zásahu. */
function postPoint(s: Session, h: Hit3D): Vec2 {
  const el = s.model.elements[h.id];
  const p = { x: h.point.x, y: h.point.y };
  if (el?.category !== 'beam') return p;
  const d = { x: el.end.x - el.start.x, y: el.end.y - el.start.y };
  const l2 = d.x * d.x + d.y * d.y;
  if (l2 < 1) return { x: el.start.x, y: el.start.y };
  const t = Math.max(0, Math.min(1, ((p.x - el.start.x) * d.x + (p.y - el.start.y) * d.y) / l2));
  return { x: Math.round(el.start.x + d.x * t), y: Math.round(el.start.y + d.y * t) };
}

/** Metody na jeden klik (zeď, střecha) a sloupek; true = zpracováno. */
function single(s: Session, m: BeamMethod, h: Hit3D): boolean {
  const c = { typeId: beamTypeOfDefaults(s), status: s.options.newStatus };
  if (m === 'wall')
    return !!s.run('beam.onWall', { wallIds: [h.id], align: beamPlaceDefaults(s).wallAlign, ...c });
  if (m === 'rafter')
    return !!s.run('beam.rafterAt', { roofId: h.id, point: { x: h.point.x, y: h.point.y }, ...c });
  if (m !== 'post') return false;
  const first = firstOf(s);
  const byHeight = beamPlaceDefaults(s).postTop === 'height';
  if (!first && !byHeight) return (keepFirst(s, { id: h.id, at: postPoint(s, h) }), true);
  firsts.delete(s);
  const point = first?.at ?? postPoint(s, h);
  const top = byHeight ? { height: beamDefaults(s).endZ } : { topId: h.id };
  s.run('beam.post', { storeyId: s.storeyId, point, ...top, ...c });
  return true;
}

/** Klik nástrojem Trám ve 3D; `tabbed` = kandidát zvolený Tabem. */
export function beam3DClick(s: Session, hits: readonly Hit3D[], tabbed: Id | null) {
  const m = beamMethod(s, '3d');
  if (!BEAM_METHODS[m].planes.includes('3d'))
    return s.toast(`Metoda „${BEAM_METHODS[m].name}“ ve 3D nejde – ${BEAM_METHODS[m].why}.`, 'bad');
  const id = tabbed ?? candidates3D(s, hits)[0];
  const hit = hits.find((h) => h.id === id);
  if (!id || !hit) return s.toast('Klikni na prvek, který metoda čeká.', 'bad');
  if (single(s, m, hit)) return;
  const at = { x: hit.point.x, y: hit.point.y };
  const first = firstOf(s);
  if (!first) {
    keepFirst(s, { id, at });
    return s.selection.only('beamIds', [id]);
  }
  if (first.id === id) return s.toast('Klikni na druhý trám.', 'bad');
  firsts.delete(s);
  const cmd = memberCommand(s, m, first, { id, at });
  if (cmd) s.run(cmd.name, cmd.params);
}

/** Esc ve 3D: zruší první klik; false = nebylo co rušit. */
export function beam3DEscape(s: Session): boolean {
  const had = !!firstOf(s);
  firsts.delete(s);
  return had;
}
