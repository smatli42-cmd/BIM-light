// Vzhled čel a úchytky z jednoho místa: na která čela změna působí (jedno, celá skříň, celá sestava, vybrané kusy), co mají
// dnes a zápis jedním příkazem cabinet.setFrontLook. Sdílí je panel skříně i panel sestavy.
import {
  assemblyMembers,
  assemblyOfMember,
  BAR_LENGTHS,
  customHandleTemplateId,
  frontFields,
  handleInfo,
  handleRequest,
  isLookFront,
  type Cabinet,
  type CabinetHandleKind,
  type FrontField,
  type FurnitureAssembly,
  type Id,
} from '@bim-light/core';
import { lookScopeOf, setLookScope, type LookScope } from '../../session/look-scope.ts';
import type { Session } from '../../session/session.ts';
import { frontsAt } from './ctx.ts';

/** Čela, na která působí Vzhled čel a Úchytky. */
export interface Look {
  readonly s: Session;
  /** Rozsahy pro cabinet.setFrontLook; víc rozsahů = jeden krok Zpět. */
  readonly at: readonly Readonly<Record<string, unknown>>[];
  /** Pole s dvířky nebo zásuvkami v rozsahu. */
  readonly fields: readonly FrontField[];
  /** Volba rozsahu „Použít na“; prázdná = není z čeho vybírat. */
  readonly scopes: readonly (readonly [LookScope, string])[];
  readonly scope: LookScope;
  readonly setScope: (v: LookScope) => void;
  /** Styl nebo úchytka se dá změnit slovy a z AI v této skříni; null = v sestavě. */
  readonly cabinet: Cabinet | null;
}

const swings = (c: Cabinet) => frontFields(c).filter((f) => isLookFront(f.cell));

/** Vzhled v editoru skříně. */
export function cabinetLook({ s, c }: { s: Session; c: Cabinet }): Look {
  const mine = swings(c);
  const hit = frontsAt(c, true);
  const same = (f: FrontField) =>
    !!hit?.some((p) => p.fronts === f.fronts && p.path.join() === f.path.join());
  // Otevřená přihrádka čelo nemá: vzhled pak platí pro celou skříň.
  const picked = hit && mine.some(same) ? hit : null;
  const a = assemblyOfMember(s.model, c.id);
  const scopes: (readonly [LookScope, string])[] = [
    ['all', 'Všechna čela'],
    ...(picked ? [['picked', 'Jen vybrané'] as const] : []),
    ...(a ? [['assembly', 'Celá sestava'] as const] : []),
  ];
  const pick = picked ? JSON.stringify(picked) : '';
  const scope = lookScopeOf(
    c.id,
    pick,
    scopes.map(([v]) => v),
  );
  const base = { s, scopes, scope, cabinet: c, setScope: (v: LookScope) => setLookScope(s, c.id, pick, v) };
  if (scope === 'assembly' && a)
    return { ...base, at: [{ assemblyId: a.id }], fields: assemblyMembers(s.model, a).flatMap(swings) };
  if (scope === 'picked' && picked)
    return {
      ...base,
      at: picked.map((p) => ({ cabinetId: c.id, path: p.path, ...(p.fronts && { fronts: true }) })),
      fields: mine.filter(same),
    };
  return { ...base, at: [{ cabinetId: c.id }], fields: mine };
}

/** Vzhled v editoru sestavy: celá sestava, nebo vybrané kusy. */
export function assemblyLook(s: Session, a: FurnitureAssembly, ids: readonly Id[]): Look {
  const pieces = assemblyMembers(s.model, a);
  const own = pieces.filter((c) => ids.includes(c.id));
  const scopes: (readonly [LookScope, string])[] = [
    ['assembly', 'Celá sestava'],
    ...(own.length ? [['picked', own.length > 1 ? 'Vybrané kusy' : 'Vybraný kus'] as const] : []),
  ];
  const pick = own.map((c) => c.id).join();
  const scope = lookScopeOf(
    a.id,
    pick,
    scopes.map(([v]) => v),
  );
  const only = scope === 'picked';
  // Vybraný kus bez čel (otevřená skříňka) změnu ostatních nehlásí jako chybu.
  const fronted = own.filter((c) => swings(c).length);
  return {
    ...{ s, scopes, scope, cabinet: null, setScope: (v) => setLookScope(s, a.id, pick, v) },
    at: only ? (fronted.length ? fronted : own).map((c) => ({ cabinetId: c.id })) : [{ assemblyId: a.id }],
    fields: (only ? own : pieces).flatMap(swings),
  };
}

/** Změna všech čel v rozsahu jako jeden krok Zpět. */
export function applyLook(l: Look, label: string, patch: Readonly<Record<string, unknown>>): boolean {
  const mark = l.s.editor.mark();
  const done = l.at.map((at) => l.s.run('cabinet.setFrontLook', { ...at, ...patch }).ok);
  if (l.at.length > 1) l.s.editor.squash(mark, label);
  l.s.changed();
  return done.some(Boolean);
}

/** Rozteč madla společná všem čelům v rozsahu; undefined = madlo nemají nebo se liší. */
export function barLength(l: Look): number | undefined {
  if (common(l, (f) => handleKey(l, f)) !== 'bar') return undefined;
  return common(l, (f) => (f.cell.handle && handleInfo(l.s.model, f.cell.handle)?.size) || undefined);
}

/** Druh úchytky jedním klikem; další klik na madlo = další rozteč z řady (pokyn uživatele 2026-12-27). */
export function setHandle(l: Look, key: string): boolean {
  const now = key === 'bar' ? barLength(l) : undefined;
  if (now === undefined) return applyLook(l, 'Úchytka', { handle: handleParam(key) });
  const next = BAR_LENGTHS.find((v) => v > now) ?? BAR_LENGTHS[0];
  return applyLook(l, 'Rozteč madla', { handle: handleParam('bar', next) });
}

/** Ubere úchytku čelům v rozsahu (Ctrl nebo Shift + klik na druh úchytky); bez úchytek to řekne. */
export function dropHandles(l: Look): boolean {
  if (l.fields.some((f) => f.cell.handle)) return applyLook(l, 'Ubrat úchytku', { handle: null });
  l.s.toast('Čela úchytku nemají, není co ubrat.');
  return false;
}

/** Hodnota společná všem čelům v rozsahu; undefined = liší se nebo žádné čelo není. */
export function common<T>(l: Look, of: (f: FrontField) => T): T | undefined {
  const [first, ...rest] = l.fields;
  if (!first) return undefined;
  const v = of(first);
  return rest.every((f) => of(f) === v) ? v : undefined;
}

/** Klíč úchytky pole: druh, `tpl:<id>` u vlastní z AI, `none` bez úchytky. */
export function handleKey(l: Look, f: FrontField): string {
  const own = customHandleTemplateId(l.s.model, f.cell.handle);
  if (own) return `tpl:${own}`;
  return (f.cell.handle && handleInfo(l.s.model, f.cell.handle)?.kind) ?? 'none';
}

export const handleParam = (key: string, size?: number) =>
  key.startsWith('tpl:')
    ? { template: key.slice(4) }
    : key === 'none'
      ? null
      : handleRequest(key as CabinetHandleKind, size);
