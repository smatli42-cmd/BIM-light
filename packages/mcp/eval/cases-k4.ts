// Zkušební zadání etapy K4 – oblouky (navrh-schodiste-ai-2 tabulka etap K4: „vřetenové a točité promptem“):
// „hráč“ volá jen nástroje mostu – stair_createPreset s tvarem curved / spiral, kontrolu a zábradlí na vnější
// straně; stopa je jedna zóna po oblouku, vřetenové má typ se skladbou s vřetenem.
import { getStair, type EvalCase } from './kit.ts';

interface ArcGet {
  zones: { kind: string; arc?: { sweep: number } | null }[];
  flights: { arc?: { inner: number; outer: number; sweep: number; center: { x: number; y: number } } }[];
}
interface Parts {
  parts: { id: string; kind: string }[];
}

export const K4_CASES: readonly EvalCase[] = [
  {
    id: 'k4-tocite',
    source: 'K4 točité promptem',
    prompt:
      'Udělej točité schodiště kolem zrcadla uprostřed haly, šířka ramene 900, zábradlí po vnější straně.',
    sample: 'schodiste-ai-hala-ctverec',
    solve(p, e, { storeyId }) {
      p.call('ai_batch', { action: 'begin', label: 'Točité schodiště' });
      // Střed haly (2 000, 2 000), zrcadlo 400: nástup 400 + 450 vpravo od středu, točí se doleva.
      const r = p.call<{ created: string[] }>('stair_createPreset', {
        storeyId,
        shape: 'curved',
        origin: { x: 2850, y: 2000 },
        direction: 90,
        turn: 'left',
        width: 900,
        radius: 400,
        railings: 'right',
      });
      const id = r.created[0] ?? '';
      p.call('ai_batch', { action: 'commit' });
      const g = getStair(p, id) as unknown as ArcGet;
      const a = g.flights[0]?.arc;
      e.eq('jedna zóna po oblouku', g.zones.length === 1 && !!g.zones[0]?.arc, true);
      e.near('střed x', a?.center.x ?? 0, 2000, 0.5);
      e.near('vnější poloměr', a?.outer ?? 0, 1300, 0.5);
      e.ok('úhel přes 180°', (a?.sweep ?? 0) > 180);
      e.clean(p, id);
    },
  },
  {
    id: 'k4-vretenove',
    source: 'K4 vřetenové promptem (navrh 2.7)',
    prompt: 'Do levého horního rohu haly dej vřetenové schodiště, točí se doprava, zábradlí venku.',
    sample: 'schodiste-ai-hala-ctverec',
    solve(p, e, { storeyId }) {
      p.call('ai_batch', { action: 'begin', label: 'Vřetenové schodiště' });
      // Vřeteno Ø 160 a šířka 900 → vnější poloměr 980; střed 1 100 od líců (rezerva 120). Výstup nahoru,
      // točí se doprava = střed po pravé ruce, nástup je tedy 80 + 450 vlevo od středu.
      const r = p.call<{ created: string[] }>('stair_createPreset', {
        storeyId,
        shape: 'spiral',
        origin: { x: 1100 - 530, y: 2900 },
        direction: 90,
        turn: 'right',
        railings: 'left',
        width: 900,
      });
      const id = r.created[0] ?? '';
      p.call('ai_batch', { action: 'commit' });
      const g = getStair(p, id) as unknown as ArcGet;
      const a = g.flights[0]?.arc;
      e.near('střed x', a?.center.x ?? 0, 1100, 0.5);
      e.near('střed y', a?.center.y ?? 0, 2900, 0.5);
      e.ok('točí doprava', (a?.sweep ?? 0) < 0);
      const parts = p.call<Parts>('stair_parts', { stairId: id }).parts;
      e.ok(
        'skladba s vřetenem',
        parts.some((x) => x.kind === 'member'),
      );
      e.clean(p, id);
    },
  },
];
