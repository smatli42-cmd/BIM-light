// Zkušební zadání etapy K3 – atyp a kontrola (navrh-schodiste-ai-2 tabulka etap K3, ukázka U4, fronta K0-1):
// „hráč“ volá jen nástroje mostu: input_shapes a stair_setStep › shapeId (tvar nepřekresluje), opravy kolizí
// ze stair_check a opravy, které nevedou za líc stěny.
import { autoFix, findings, flight, getStair, type EvalCase } from './kit.ts';

const created = (r: { created: string[] }) => r.created[0] ?? '';

interface Shape {
  id: string;
  closed: boolean;
  steps?: number[];
}
interface Steps {
  steps: { number: number; outline: { x: number; y: number }[] | null }[];
}

export const K3_CASES: readonly EvalCase[] = [
  {
    id: 'u4-nastupni-stupen',
    source: 'U4, K3 (ukázat místo popsat)',
    prompt: 'První stupeň udělej podle té křivky, co jsem nakreslil.',
    sample: 'schodiste-ai-atyp',
    solve(p, e, { storeyId }) {
      const sum = p.call<{ stairs: { id: string }[] }>('project_summary', {});
      const id = sum.stairs[0]?.id ?? '';
      const shapes = p.call<Shape[]>('input_shapes', { stairId: id, closedOnly: true });
      const shape = shapes.find((x) => x.steps?.includes(1));
      e.ok('tvar nad prvním stupněm', !!shape);
      p.call('ai_batch', { action: 'begin', label: 'Nástupní stupeň' });
      p.call('stair_setStep', { stairId: id, step: 1, shapeId: shape?.id ?? '', lock: true });
      p.call('ai_batch', { action: 'commit' });
      const s1 = p.call<Steps>('stair_get', { stairId: id, detail: 'steps' }).steps[0];
      e.ok('obrys je širší než rameno', Math.max(...(s1?.outline ?? []).map((q) => q.x)) > 1300);
      e.eq('podlaží', storeyId.length > 0, true);
      e.eq(
        'bez kolizí',
        findings(p, id).filter((f) => f.key === 'clash' || f.key === 'door'),
        [],
      );
    },
  },
  {
    id: 'kolize-stena-dvere',
    source: 'K3 kolize s dveřmi a stěnami',
    prompt: 'Zkontroluj schodiště – nevadí stěně a dveřím? Oprav to.',
    sample: 'schodiste-kolize',
    solve(p, e) {
      const id = p.call<{ stairs: { id: string }[] }>('project_summary', {}).stairs[0]?.id ?? '';
      p.call('ai_batch', { action: 'begin', label: 'Oprava kolizí' });
      for (let round = 0; round < 3; round++) {
        const f = findings(p, id).find((x) => x.key === 'clash' || x.key === 'door');
        const fix = f?.fixes?.[0];
        if (!fix) break;
        p.call(fix.tool ?? fix.command, fix.args);
      }
      p.call('ai_batch', { action: 'commit' });
      const left = findings(p, id).filter((f) => f.key === 'clash' || f.key === 'door');
      e.eq('kolize zmizely', left, []);
    },
  },
  {
    id: 'k0-1-oprava-u-steny',
    source: 'fronta K0-1, K3',
    prompt: 'Přímé schodiště podél levé stěny, ale jen do y 4 300 (dál je skříň).',
    sample: 'schodiste-ai-hala',
    solve(p, e, { storeyId }) {
      const id = created(
        p.call('stair_create', {
          storeyId,
          footprint: [
            flight(
              [
                [0, 300],
                [0, 4300],
              ],
              [
                [1000, 300],
                [1000, 4300],
              ],
            ),
          ],
        }),
      );
      const fixes = findings(p, id).flatMap((f) => f.fixes ?? []);
      e.ok(
        'žádná oprava stopy nevede za líc stěny',
        !fixes.some((f) => f.command === 'stair.setFootprint' && f.args['length'] !== undefined),
      );
      autoFix(p, id);
      e.eq(
        'bez kolize se stěnou',
        findings(p, id).filter((f) => f.key === 'clash'),
        [],
      );
      e.ok('schodiště existuje', getStair(p, id).risers > 0);
    },
  },
  {
    id: 'a-navrh-z-prostoru',
    source: 'K3 stair.propose (varianta A „prostor“)',
    prompt: 'Nevím, jaký tvar – navrhni schodiště do haly, ať se tam vejde a nevadí dveřím.',
    sample: 'schodiste-ai-hala-l',
    solve(p, e, { storeyId }) {
      const space = [
        { x: 0, y: 0 },
        { x: 3600, y: 0 },
        { x: 3600, y: 3600 },
        { x: 0, y: 3600 },
      ];
      const r = p.call<{
        variants: { ok: boolean; label: string; create: { args: Record<string, unknown> } }[];
      }>('stair_propose', {
        storeyId,
        space,
      });
      e.ok('aspoň dvě varianty', r.variants.length >= 2);
      const pick = r.variants.find((v) => v.ok) ?? r.variants[0];
      p.call('ai_batch', { action: 'begin', label: 'Schodiště z návrhu' });
      const id = created(p.call('stair_create', pick?.create.args ?? {}));
      p.call('ai_batch', { action: 'commit' });
      e.eq('n × h/b jako v návrhu', getStair(p, id).label, pick?.label);
      e.eq(
        'bez kolizí',
        findings(p, id).filter((f) => f.key === 'clash' || f.key === 'door'),
        [],
      );
    },
  },
];
