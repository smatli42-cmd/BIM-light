// Povrchy, úpravy povrchů, materiály a popisky ve velkém okně Editoru typů (docs/maketa-editor-typu-ostatni.md
// 2.8–2.10): který popis druhu patří záložce a co je navíc kolem kostry (lišta výběru materiálu, smazání popisky).
import { labelTypesOf } from '@bim-light/core';
import type { ComponentChildren } from 'preact';
import { MATERIALS_TAB } from '../../../session/material-pick.ts';
import type { Session } from '../../../session/session.ts';
import { DeleteLabelType } from '../../label-editor/DeleteLabelType.tsx';
import { isLabelTab, LABELS_TAB } from '../../label-editor/labels-tab.ts';
import { labelUi, setLabelUi } from '../../label-editor/state.ts';
import { PickBar } from '../../materials/MaterialsTab.tsx';
import { KindShell } from '../shell/KindShell.tsx';
import type { Kind } from '../type-kinds.ts';
import { COVERING_KIND, keepCovering } from './covering-kind.tsx';
import { LABEL_KIND } from './label-kind.tsx';
import { LOOK_KIND } from './look-kind.tsx';
import { MATERIAL_KIND } from './material-kind.tsx';

/** Po Zpět / Znovu mohl otevřený materiál nebo typ popisky zmizet. */
const keepMaterial = (s: Session) => {
  if (s.typeEditor && !s.model.materials[s.typeEditor]) s.typeEditor = MATERIALS_TAB;
};
const keepLabel = (s: Session) => {
  if (s.typeEditor && !isLabelTab(s, s.typeEditor)) s.typeEditor = LABELS_TAB;
};

function Labels({ s }: { s: Session }) {
  const { deleting } = labelUi(s);
  const gone = deleting ? labelTypesOf(s.model.display)[deleting] : undefined;
  if (deleting && !gone) setLabelUi(s, { deleting: null });
  return (
    <>
      <KindShell s={s} kind={LABEL_KIND} />
      {gone && <DeleteLabelType key={gone.id} s={s} type={gone} />}
    </>
  );
}

const Materials = ({ s }: { s: Session }) => (
  <>
    <PickBar s={s} m={s.model.materials[s.typeEditor ?? '']} />
    <KindShell s={s} kind={MATERIAL_KIND} />
  </>
);

interface Shell {
  readonly keep: (s: Session) => void;
  readonly body: ComponentChildren;
}

export function surfaceShell(s: Session, kind: Kind): Shell | null {
  if (kind === 'coverings')
    return { keep: keepCovering, body: <KindShell key={kind} s={s} kind={COVERING_KIND} /> };
  // Povrch v knihovně zůstane i po Zpět, chybějící vlastní povrch nahradí první použitý.
  if (kind === 'appearances')
    return { keep: () => undefined, body: <KindShell key={kind} s={s} kind={LOOK_KIND} /> };
  if (kind === 'materials') return { keep: keepMaterial, body: <Materials key={kind} s={s} /> };
  if (kind === 'labels') return { keep: keepLabel, body: <Labels key={kind} s={s} /> };
  return null;
}
