// Krov střechy zrcadlené na místě (RD-94): zrcadlení obrátí pořadí hran obrysu, takže klíč „krokev 7 roviny 0“
// potom patří trámu na druhé straně střechy. Trámy generátoru proto dostanou klíč podle místa, kam je
// zrcadlení přeneslo – zamčený, smazaný i navázaný trám zůstane na své straně.
import type { Beam } from '../beam/types.ts';
import type { Id } from '../ids/index.ts';
import { putElements, putSlabOpenings } from '../model/update.ts';
import type { Model } from '../model/types.ts';
import type { Vec2 } from '../geometry/index.ts';
import { findRoof } from '../roof/queries.ts';
import { mirroredEdge } from '../roof/rehost.ts';
import { frameBeams, frameOfRoof } from './generate.ts';
import { frameMembers } from './members.ts';
import type { MemberSpec, P3 } from './spec.ts';
import type { RoofFrame } from './types.ts';

/** Nejdál může být protějšek trámu (konec pozednice se řídí stěnami, které se zrcadlí zvlášť), mm. */
const NEAR = 400;

const middle = (s: MemberSpec): P3 => ({
  x: (s.start.x + s.end.x) / 2,
  y: (s.start.y + s.end.y) / 2,
  z: (s.start.z + s.end.z) / 2,
});

const members = (m: Model, f: RoofFrame): MemberSpec[] => {
  const roof = findRoof(m, f.roofId);
  return roof ? frameMembers(m, roof, f.settings) : [];
};

/** Otvory ve střeše (okna, vikýře) na zrcadleném místě – v modelu se přesunou až po střeše. */
function withTurnedHoles(m: Model, roofId: Id, at: (p: Vec2) => Vec2): Model {
  const turned = Object.values(m.slabOpenings).flatMap((o) =>
    o.hostIds.includes(roofId) ? [{ ...o, outline: o.outline.map(at).reverse() }] : [],
  );
  return turned.length ? putSlabOpenings(m, turned) : m;
}

/** Klíč před zrcadlením → klíč po něm; páry od nejbližších, každý trám jen jednou. */
function pairedKeys(before: readonly MemberSpec[], after: readonly MemberSpec[], at: (p: Vec2) => Vec2) {
  const mids = after.map((s) => ({ s, p: middle(s) }));
  const pairs = before
    .flatMap((s) => {
      const c = middle(s);
      const q = at(c);
      return mids.flatMap(({ s: x, p }) => {
        const d = Math.hypot(p.x - q.x, p.y - q.y, p.z - c.z);
        return x.role === s.role && d < NEAR ? [{ from: s.key, to: x.key, d }] : [];
      });
    })
    .sort((a, b) => a.d - b.d);
  const out = new Map<string, string>();
  const taken = new Set<string>();
  for (const { from, to } of pairs) {
    if (out.has(from) || taken.has(to)) continue;
    out.set(from, to);
    taken.add(to);
  }
  return out;
}

/** Klíč po zrcadlení: celý trám podle místa, kus u otvoru podle svého trámu, výměna podle roviny. */
function keyMapper(whole: ReadonlyMap<string, string>, edges: number): (key: string) => string {
  const flip = (s: string) => s.replace(/\.([01])/g, (_x, d) => (d === '0' ? '.1' : '.0'));
  return (key) => {
    const same = whole.get(key);
    if (same) return same;
    const [, base = key, part = ''] = /^(.*?)((?:\.(?:d|h|m\d+|[01]))+)$/.exec(key) ?? [];
    const host = whole.get(base);
    if (host) return host + (base.startsWith('w') ? flip(part) : part);
    // Výměna `x<rovina>.…` a krajní krokev otvoru `r<rovina>:x…-holea / -holeb` (strany se prohodí).
    const edge = (e: string) => mirroredEdge(Number(e), edges);
    return key
      .replace(/^r(\d+):/, (_x, e) => `r${edge(e)}:`)
      .replace(/(^|:)x(\d+)\./, (_x, pre, e) => `${pre}x${edge(e)}.`)
      .replace(/hole([ab])/, (_x, s) => (s === 'a' ? 'holeb' : 'holea'));
  };
}

/** Přečísluje trámy a smazané klíče krovu střechy, kterou `after` má zrcadlenou shodností `at`. */
export function mirrorFrameKeys(before: Model, after: Model, roofId: Id, at: (p: Vec2) => Vec2): Model {
  const frame = frameOfRoof(after, roofId);
  const roof = findRoof(after, roofId);
  // Střechu vikýře tvaruje znovu vikýř (vlastní pořadí hran), její krov přečíslovat nejde.
  if (!frame || !roof || roof.generator) return after;
  // Celé trámy (klíč zamčené nebo smazané krokve pod otvorem) a trámy s otvory (kusy, výměny).
  const bare = (m: Model): Model => ({ ...m, slabOpenings: {} });
  const whole = new Map([
    ...pairedKeys(members(bare(before), frame), members(bare(after), frame), at),
    ...pairedKeys(members(before, frame), members(withTurnedHoles(after, roofId, at), frame), at),
  ]);
  const keyOf = keyMapper(whole, roof.outline.length);
  const beams = frameBeams(after, frame.id).flatMap((b): Beam[] => {
    const g = b.generator;
    return g?.key ? [{ ...b, generator: { ...g, key: keyOf(g.key) } }] : [];
  });
  const removed = frame.removed.map(keyOf);
  return putElements(
    { ...after, roofFrames: { ...after.roofFrames, [frame.id]: { ...frame, removed } } },
    beams,
  );
}
