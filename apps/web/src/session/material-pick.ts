// Záložka Materiály v Editoru typů a výběr materiálu přes „…“ (rozhodnutí uživatele 2026-12-08; Revit
// Material Browser, Archicad Stavební materiály): „…“ u výběru otevře záložku s tím materiálem; po
// potvrzení se zvolený materiál vrátí stejným příkazem, jako by se vybral ze seznamu, a okno se vrátí
// tam, odkud se přišlo. Stav jen v rozhraní (model mění jen příkazy, základ 6).
import type { Id } from '@bim-light/core';
import type { Session } from './session.ts';

/** Hodnota s.typeEditor pro záložku Materiály bez vybraného materiálu. */
export const MATERIALS_TAB = '#materialy';

export interface MaterialPick {
  /** Kam se vrátit (s.typeEditor před otevřením; null = okno bylo zavřené). */
  readonly returnTo: Id | null;
  /** Materiál před otevřením (potvrzení stejného nic nezapíše). */
  readonly current: Id | null;
  /** Co se vybírá (např. „vrstva 2 typu Zdivo 300“) – nápis v liště potvrzení. */
  readonly label: string;
  /** Typ, ve kterém se vybírá, jak vypadal při otevření; null = výběr mimo Editor typů. */
  readonly target: unknown;
  /** Zapíše vybraný materiál stejným příkazem jako výběr ze seznamu. */
  readonly apply: (materialId: Id) => void;
}

const picks = new WeakMap<Session, MaterialPick>();

/** Záznam modelu s tímto id (typ kteréhokoli druhu); null = není. Model je neměnný, takže stačí porovnat odkaz. */
function recordOf(s: Session, id: Id | null): unknown {
  if (!id) return null;
  for (const part of Object.values(s.model) as unknown[])
    if (part && typeof part === 'object' && Object.hasOwn(part, id)) return (part as Record<Id, unknown>)[id];
  return null;
}

export const materialPickOf = (s: Session): MaterialPick | undefined => picks.get(s);

/** Otevře záložku Materiály (s materiálem, je-li v projektu). */
export function openMaterials(s: Session, materialId?: Id | null) {
  picks.delete(s);
  s.typeEditor = materialId && s.model.materials[materialId] ? materialId : MATERIALS_TAB;
  s.changed();
}

/** „…“ u výběru materiálu: záložka Materiály s aktuálním materiálem a lišta Použít / Zpět. */
export function startMaterialPick(s: Session, current: Id | null, label: string, apply: (id: Id) => void) {
  const returnTo = s.typeEditor;
  openMaterials(s, current);
  picks.set(s, { returnTo, current, label, target: recordOf(s, returnTo), apply });
}

/** Potvrdí výběr: zapíše materiál a vrátí okno na původní místo. */
export function confirmMaterialPick(s: Session, materialId: Id) {
  const p = picks.get(s);
  if (!p) return;
  picks.delete(s);
  // Typ se mezitím změnil nebo zmizel (Zpět, AI): vrstva, pro kterou se vybíralo, už nemusí být ta samá (13-4).
  const now = recordOf(s, p.returnTo);
  if (now !== p.target)
    s.toast(`Materiál se nepoužil: ${p.label} se mezitím změnil(a). Vyber ho znovu.`, 'bad');
  else if (materialId !== p.current) p.apply(materialId);
  s.typeEditor = p.target && !now ? null : p.returnTo;
  s.changed();
}

/** Zruší výběr bez změny a vrátí okno na původní místo. */
export function cancelMaterialPick(s: Session) {
  const p = picks.get(s);
  if (!p) return;
  picks.delete(s);
  s.typeEditor = p.returnTo;
  s.changed();
}

/** Odchod ze záložky jinudy (jiná záložka, zavření okna): výběr zapomene. */
export const dropMaterialPick = (s: Session): void => void picks.delete(s);
