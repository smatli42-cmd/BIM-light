// Políčko nad číslem kóty v editoru skříně (navrh-editor-skrine 2.4): šířka, výška nebo hloubka skříně a stolu.
import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { legScopeOf } from '../../session/cabinet-leg-tool.ts';
import { autoDimEdit, gapAxis } from '@bim-light/core';
import type { EditorViewKind } from './editor-drawing.ts';
import type { DimLabel } from './front-overlay.ts';
import { chooseDimMove, takeDimMove } from './dim-drive.ts';
import { selectOnOpen } from '../kit/select-on-open.ts';
import { typedNumber } from '../kit/typed-number.ts';

/** Zápis čísla z kóty: šířka, výška nebo hloubka skříně; automatická kóta přes jádro. */
function commitDim(s: Session, id: string, view: EditorViewKind, l: DimLabel, text: string) {
  const t = l.dim.target;
  // Kóta ukazuje celé mm: nepřepsané číslo se nezapisuje, jinak by zaokrouhlilo skutečný rozměr.
  if (text.trim() === String(l.dim.value)) return;
  // Poloha od hrany smí být nula, délka ne; co číslo není, pole řekne samo.
  const place = t.kind === 'legs' || t.kind === 'tableLeg';
  const n = typedNumber(text, place ? { min: 0 } : t.kind === 'user' ? { min: 1 } : 'positive');
  if (!Number.isFinite(n)) return;
  if (t.kind === 'auto') return commitAuto(s, id, view, t.key, n);
  // Řídicí kóta (A1a): nová délka úseku posune vybraný dílec (jádro cabinet.setDimValue).
  if (t.kind === 'user') {
    const move = takeDimMove();
    s.run('cabinet.setDimValue', {
      cabinetId: id,
      dimId: t.id,
      segment: t.segment ?? 0,
      value: n,
      ...(move && { move }),
    });
    return;
  }
  // Světlost vybrané přihrádky (průchod nábytkem 2026-12-27).
  if (t.kind === 'space') {
    if (t.path) s.run('cabinet.setSpaceSize', { cabinetId: id, path: t.path, size: n });
    return;
  }
  // Dočasná kóta nožky nebo lišty (navrh-nozky 3.7).
  if (t.kind === 'legs') {
    if (t.key === 'setback') return void s.run('cabinet.setPlinth', { cabinetId: id, setback: n });
    return void s.run('cabinet.setCorpus', { cabinetId: id, legs: { [t.key]: n } });
  }
  // Živá míra nohy stolu od hrany desky; s volbou Všechny se posunou souměrně.
  if (t.kind === 'tableLeg') {
    const leg = s.model.cabinets[id]?.profileParts
      ?.find((p) => p.id === t.partId)
      ?.gen?.startsWith('table:leg:');
    const all = !!leg && legScopeOf(id) === 'vsechny';
    return void s.run('cabinet.setTableLeg', { cabinetId: id, partId: t.partId, all, ...gapAxis(t, n) });
  }
  const table = s.model.cabinets[id]?.kind === 'table';
  s.run(table ? 'cabinet.setTable' : 'cabinet.setCorpus', { cabinetId: id, [t.kind]: n });
}

/** Automatická kóta: změna rozměru dílu (jádro autoDimEdit); sokl, spára, úchytka – jen hláška. */
function commitAuto(s: Session, id: string, view: EditorViewKind, key: string, n: number) {
  const c = s.model.cabinets?.[id];
  if (!c || view === 'plan') return;
  const cmd = autoDimEdit(s.model, c, view, key, n);
  if (!cmd) return s.toast('Tuto kótu nejde přepsat – změň rozměr dílu jinou kótou nebo v Rozměrech');
  s.run(cmd.name, cmd.params);
}

/** Políčko nad číslem kóty (Mozaik: klik na kótu = přepsat číslo); Enter potvrdí, Esc zruší. */
export function DimInput(p: { s: Session; id: string; view: EditorViewKind; l: DimLabel; done: () => void }) {
  const { l } = p;
  const ref = useRef<HTMLInputElement>(null);
  // Hned v zápisu, číslo označené: první klávesa ho přepíše (připomínka uživatele 2026-12-11 / 5).
  // Klik na jinou kótu při psaní: pole ukáže její číslo, rozepsané patřilo té první.
  useLayoutEffect(() => {
    if (ref.current) ref.current.value = String(l.dim.value);
    selectOnOpen(ref.current);
  }, [l]);
  // Zavřené políčko bez zápisu zahodí volbu, co posunout (jinak by ji použilo příští číslo).
  useEffect(() => () => chooseDimMove(null), []);
  return (
    <input
      ref={ref}
      class="cab-dim-input"
      data-testid="cab-dim-input"
      style={{ left: `${l.x - 32}px`, top: `${l.y - 12}px` }}
      defaultValue={String(l.dim.value)}
      title={
        l.dim.target.kind === 'user'
          ? 'Délka úseku v mm – posune vybraný dílec'
          : 'Rozměr v mm – Enter potvrdí'
      }
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          commitDim(p.s, p.id, p.view, l, e.currentTarget.value);
          p.done();
        }
        if (e.key === 'Escape') p.done();
        e.stopPropagation();
      }}
      onBlur={p.done}
    />
  );
}
