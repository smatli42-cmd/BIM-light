// Políčko nad číslem kóty v editoru skříně (navrh-editor-skrine 2.4): přihrádka, šířka nebo výška skříně.
import { useLayoutEffect, useRef } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { autoDimEdit } from '@bim-light/core';
import type { EditorViewKind } from './editor-drawing.ts';
import type { DimLabel } from './front-overlay.ts';

/** Zápis čísla z kóty: přihrádka (prázdné = rovnoměrná), šířka nebo výška skříně. */
function commitDim(s: Session, id: string, view: EditorViewKind, l: DimLabel, text: string) {
  const t = l.dim.target;
  const n = Number(text.replace(',', '.'));
  if (t.kind === 'auto') return commitAuto(s, id, view, t.key, n);
  if (t.kind === 'space') {
    if (!text.trim()) return s.run('cabinet.setSpaceSize', { cabinetId: id, path: t.path, size: null });
    if (n > 0) s.run('cabinet.setSpaceSize', { cabinetId: id, path: t.path, size: n });
    return;
  }
  if (n > 0) s.run('cabinet.setCorpus', { cabinetId: id, [t.kind]: n });
}

/** Automatická kóta: změna rozměru dílu (jádro autoDimEdit); sokl, spára, úchytka – jen hláška. */
function commitAuto(s: Session, id: string, view: EditorViewKind, key: string, n: number) {
  const c = s.model.cabinets?.[id];
  if (!c || view === 'plan' || !(n > 0)) return;
  const cmd = autoDimEdit(s.model, c, view, key, n);
  if (!cmd) return s.toast('Tuto kótu nejde přepsat – změň rozměr dílu jinou kótou nebo v Rozměrech');
  s.run(cmd.name, cmd.params);
}

/** Políčko nad číslem kóty (Mozaik: klik na kótu = přepsat číslo); Enter potvrdí, Esc zruší. */
export function DimInput(p: { s: Session; id: string; view: EditorViewKind; l: DimLabel; done: () => void }) {
  const { l } = p;
  const ref = useRef<HTMLInputElement>(null);
  // Hned v zápisu, číslo označené: první klávesa ho přepíše (připomínka uživatele 2026-12-11 / 5).
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.focus();
    el.select();
  }, [l]);
  return (
    <input
      ref={ref}
      class="cab-dim-input"
      data-testid="cab-dim-input"
      style={{ left: `${l.x - 32}px`, top: `${l.y - 12}px` }}
      defaultValue={String(l.dim.value)}
      title="Světlost v mm; prázdné = rovnoměrná"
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
