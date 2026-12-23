// Lamelové obklady skříně (atyp A3d, navrh-atyp-a3d kap. 4, STAV-nabytek-atyp A3d Rozhodl Code 4–6): lamely
// z profilu knihovny po hostiteli (ohýbaná deska, líc rovné desky, vlastní dráha), rozmístění jako mřížka
// v Revitu (pevná rozteč / počet / největší rozteč, zarovnání), podklad filc nebo deska. Každé jeden krok Zpět.
import { nextSlatId, slatLayoutOf, type SlatClad, type SlatHost } from '../../cabinet/slat-clad.ts';
import type { BoardRole, Cabinet } from '../../cabinet/types.ts';
import type { SlatLayout } from '../../geometry/slat-layout.ts';
import type { Model } from '../../model/types.ts';
import { S } from '../schema.ts';
import { defineCommand, fail, type CommandContext } from '../types.ts';
import { bentPathOf, type BentPathIn } from './bent-path.ts';
import { FIELDS } from './slats-fields.ts';
import { pickProfile } from './profile-pick.ts';
import { cabinetOf, checkMaterial, ensureMaterial, GROUP, putCabinet } from './shared.ts';

type HostIn = { kind: 'bent' | 'board' | 'path'; id?: string; face?: 'front' | 'back' } & BentPathIn;

interface SlatsIn {
  host?: HostIn;
  profileId?: string;
  template?: string;
  name?: string;
  role?: BoardRole;
  z?: number;
  height?: number;
  from?: number;
  to?: number;
  layout?: Partial<SlatLayout>;
  backing?: { kind?: 'felt' | 'board'; thickness?: number; materialId?: string | null } | null;
  supply?: SlatClad['supply'] | null;
  materialId?: string | null;
}

function hostOf(m: Model, c: Cabinet, h: HostIn): SlatHost {
  if (h.kind === 'bent') {
    if (!c.bentBoards?.some((x) => x.id === h.id)) fail('not-found', `Ohýbaná deska ${h.id} ve skříni není`);
    return { kind: 'bent', id: h.id as string };
  }
  if (h.kind === 'board') {
    const b = c.boards.find((x) => x.id === h.id) ?? fail('not-found', `Dílec ${h.id} ve skříni není`);
    if (b.orientation === 'flat') fail('invalid', 'Lamely jdou jen na svislý dílec (bok, záda, dvířka)');
    return { kind: 'board', id: b.id, face: h.face ?? 'front' };
  }
  const d = bentPathOf(m, c, h) ?? fail('invalid', 'host path: zadej path, blockId, nebo follow');
  return { kind: 'path', ...d };
}

/** Výchozí výška a spodek podle hostitele. */
function hostRange(c: Cabinet, h: SlatHost): { z: number; height: number } {
  if (h.kind === 'bent') {
    const b = c.bentBoards?.find((x) => x.id === h.id);
    if (b) return { z: b.z, height: b.height };
  }
  if (h.kind === 'board') {
    const b = c.boards.find((x) => x.id === h.id);
    if (b) return { z: b.z, height: b.width };
  }
  return { z: 0, height: 600 };
}

function backingOf(m: Model, old: SlatClad['backing'], p: SlatsIn['backing'], ctx: CommandContext) {
  if (p === null) return { model: m, backing: undefined };
  if (p === undefined && old) return { model: m, backing: old };
  const kind = p?.kind ?? old?.kind ?? 'felt';
  const thickness = p?.thickness ?? old?.thickness ?? 9;
  if (p?.materialId !== undefined) {
    checkMaterial(m, p.materialId);
    return { model: m, backing: { kind, thickness, ...(p.materialId && { materialId: p.materialId }) } };
  }
  // Materiál platí pro svůj druh podkladu: přežije změnu tloušťky, ne přepnutí filc × deska.
  const kept = old?.kind === kind ? old.materialId : undefined;
  if (kind !== 'felt' || kept)
    return { model: m, backing: { kind, thickness, ...(kept && { materialId: kept }) } };
  const got = ensureMaterial(m, 'felt-black', ctx.newId);
  return { model: got.model, backing: { kind, thickness, ...(got.id && { materialId: got.id }) } };
}

/** Horní mez počtu lamel jednoho obkladu (ochrana 3D a výpisu; Rozhodl Code A3d 11). */
const MAX_SLATS = 2000;

function checked(m: Model, c: Cabinet, s: SlatClad): SlatClad {
  checkMaterial(m, s.materialId);
  const { kind, value } = s.layout;
  if (kind === 'count' ? value > MAX_SLATS : value < 1)
    fail(
      'invalid',
      kind === 'count' ? `Nejvýš ${MAX_SLATS} lamel v jednom obkladu` : 'Rozteč musí být aspoň 1 mm',
    );
  const r = slatLayoutOf(m, c, s);
  if (!r) fail('invalid', 'Hostitel lamel nemá dráhu nebo profil chybí');
  if (r.positions.length > MAX_SLATS)
    fail('invalid', `Nejvýš ${MAX_SLATS} lamel v jednom obkladu (zvětši rozteč)`);
  if (!r.positions.length) fail('invalid', 'Na dráhu se nevejde ani jedna lamela (zkrať odsazení from / to)');
  if (!(s.height > 0)) fail('invalid', 'Délka lamel musí být kladná');
  return s;
}

const withSlats = (c: Cabinet, list: readonly SlatClad[]): Cabinet => {
  const { slatClads: _s, ...rest } = c;
  return list.length ? { ...rest, slatClads: list } : rest;
};

/** Sada lamel podle id nebo aliasu slatsId (fronta-nalezu-2 PM5-13). */
function slatIn(c: Cabinet, p: SlatRef): SlatClad {
  const id = p.id ?? p.slatsId ?? fail('invalid-params', 'Zadej id (nebo slatsId) lamelového obkladu.');
  return c.slatClads?.find((x) => x.id === id) ?? fail('not-found', `Lamelový obklad ${id} ve skříni není`);
}

interface SlatRef {
  readonly id?: string;
  readonly slatsId?: string;
}
const SLAT_REF = {
  id: { type: 'string', description: 'id lamelového obkladu' },
  slatsId: { type: 'string', description: 'totéž co id (alias)' },
} as const;

const layoutOf = (old: SlatLayout | undefined, p: Partial<SlatLayout> | undefined): SlatLayout => ({
  kind: p?.kind ?? old?.kind ?? 'pitch',
  value: p?.value ?? (p?.kind && p.kind !== old?.kind ? (p.kind === 'count' ? 50 : 40) : (old?.value ?? 40)),
  justify: p?.justify ?? old?.justify ?? 'center',
});

export const cabinetAddSlats = defineCommand<SlatsIn & { cabinetId: string }>({
  name: 'cabinet.addSlats',
  label: 'Lamely',
  description:
    'Nábytek: lamelový obklad (lamely, obklad čela pultu recepce, žaluzie) (A3d): lamely z profilu (výchozí šablona lamela-27x13) svisle, kolmo na dráhu hostitele – ' +
    'host bent = vnější líc ohýbané desky, board = líc svislého dílce (face), path = vlastní dráha vpravo od směru. ' +
    'Rozteč po líci podkladu; layout pitch / count / maxPitch + justify (jako mřížka v Revitu); podklad výchozí ' +
    'filc 9 mm. Výpis: lamely počet × délka, rozteč, bm, podklad m², nákup (supply). Vrátí id (l1…). Dotaz ' +
    'cabinet.slats.',
  group: GROUP,
  params: S.object({ cabinetId: S.id, ...FIELDS }, ['cabinetId', 'host']),
  examples: [
    {
      cabinetId: 'cab1',
      host: { kind: 'bent', id: 'o1' },
      template: 'lamela-27x13',
      layout: { kind: 'pitch', value: 40 },
    },
    {
      cabinetId: 'cab1',
      host: { kind: 'board', id: 'd5', face: 'front' },
      layout: { kind: 'count', value: 12 },
    },
  ],
  run(model0, p, ctx) {
    const c = cabinetOf(model0, p.cabinetId);
    const host = hostOf(model0, c, p.host ?? fail('invalid', 'Zadej host'));
    const picked = pickProfile(
      model0,
      p.profileId ? { profileId: p.profileId } : { template: p.template ?? 'lamela-27x13' },
      ctx,
    );
    const { model, backing } = backingOf(picked.model, undefined, p.backing, ctx);
    const range = hostRange(c, host);
    const s = checked(model, c, {
      id: nextSlatId(c),
      name: p.name?.trim() || 'lamely',
      role: p.role ?? 'panel',
      host,
      profileId: picked.id,
      z: p.z ?? range.z,
      height: p.height ?? range.height,
      ...(p.from && { from: p.from }),
      ...(p.to && { to: p.to }),
      layout: layoutOf(undefined, p.layout),
      ...(backing && { backing }),
      ...(p.supply && { supply: p.supply }),
      ...(p.materialId && { materialId: p.materialId }),
    });
    return { model: putCabinet(model, withSlats(c, [...(c.slatClads ?? []), s])), created: [s.id] };
  },
});

export const cabinetSetSlats = defineCommand<SlatsIn & SlatRef & { cabinetId: string }>({
  name: 'cabinet.setSlats',
  label: 'Upravit lamely',
  description:
    'Změní hostitele, profil, výšku, odsazení from / to, rozmístění (layout), podklad (null = bez), nákup ' +
    '(supply, null = bez), materiál nebo název lamelového obkladu.',
  group: GROUP,
  params: S.object({ cabinetId: S.id, ...SLAT_REF, ...FIELDS }, ['cabinetId']),
  run(model0, p, ctx) {
    const c = cabinetOf(model0, p.cabinetId);
    const old = slatIn(c, p);
    const picked =
      p.profileId || p.template ? pickProfile(model0, p, ctx) : { model: model0, id: old.profileId };
    const { model, backing } = backingOf(picked.model, old.backing, p.backing, ctx);
    const { backing: _b, supply: _s, materialId: _m, from: _f, to: _t, ...keep } = old;
    const supply = p.supply === undefined ? old.supply : p.supply;
    const mat = p.materialId === undefined ? old.materialId : p.materialId;
    const [from, to] = [p.from ?? old.from, p.to ?? old.to];
    const s = checked(model, c, {
      ...keep,
      ...(p.host && { host: hostOf(model0, c, p.host) }),
      profileId: picked.id,
      ...(p.name?.trim() && { name: p.name.trim() }),
      ...(p.role && { role: p.role }),
      ...(p.z !== undefined && { z: p.z }),
      ...(p.height !== undefined && { height: p.height }),
      ...(from && { from }),
      ...(to && { to }),
      layout: layoutOf(old.layout, p.layout),
      ...(backing && { backing }),
      ...(supply && { supply }),
      ...(mat && { materialId: mat }),
    });
    const list = (c.slatClads ?? []).map((x) => (x.id === old.id ? s : x));
    return { model: putCabinet(model, withSlats(c, list)) };
  },
});

export const cabinetDeleteSlats = defineCommand<SlatRef & { cabinetId: string }>({
  name: 'cabinet.deleteSlats',
  label: 'Smazat lamely',
  description: 'Smaže lamelový obklad skříně (lamely i podklad); ohýbaná deska zůstane.',
  group: GROUP,
  params: S.object({ cabinetId: S.id, ...SLAT_REF }, ['cabinetId']),
  run(model, p) {
    const c = cabinetOf(model, p.cabinetId);
    const old = slatIn(c, p);
    return {
      model: putCabinet(
        model,
        withSlats(
          c,
          (c.slatClads ?? []).filter((x) => x.id !== old.id),
        ),
      ),
    };
  },
});
