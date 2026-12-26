// Materiál potahu a pěny čalounění (STAV-calouneni 2); každá volba je jeden příkaz a krok Zpět.
import { type CustomTemplate, type ItemType, type Model } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { MaterialField } from '../materials/MaterialPicker.tsx';

/** Materiály vzoru v panelu: potah a pěna; podklad jen se svou tloušťkou. Vlastní tvar má pod nimi své role. */
const ROLES = [
  ['fabric', 'Potah'],
  ['foam', 'Pěna'],
  ['board', 'Podklad'],
] as const;

/** Role šablony, která není jen z měkkého povrchu (vlastní tvar modeláře): potah i rám se jmenují podle ní. */
function ownRoles(m: Model, type: ItemType | undefined): CustomTemplate['roles'] {
  const id = type && 'custom' in type.source ? type.source.custom : undefined;
  const t = id ? m.itemTemplates[id] : undefined;
  return t?.parts.some((p) => p.shape.kind !== 'cushion') ? t.roles : [];
}

/** Role materiálu vzoru s popiskem; `noBase` = podklad má nulovou tloušťku, jeho materiál není co měnit. */
export function upholsteryRoles(m: Model, type: ItemType | undefined, noBase: boolean) {
  const has = (k: string) => !!type && k in type.materials;
  const known: readonly (readonly [string, string])[] = ROLES.filter(
    ([k]) => has(k) && !(k === 'board' && noBase),
  );
  const own = ownRoles(m, type).filter((r) => has(r.key) && !ROLES.some(([k]) => k === r.key));
  return [...known, ...own.map((r) => [r.key, r.label] as const)];
}

/** Potah a pěna: změna najde nebo založí typ s jiným materiálem, ostatní kusy zůstanou. */
export function UpholsteryMaterials(p: {
  s: Session;
  type: ItemType | undefined;
  testid: string;
  /** Podklad má nulovou tloušťku – jeho materiál není co měnit. */
  noBase?: boolean;
  on: (role: string, materialId: string) => void;
}) {
  const { s, type } = p;
  return (
    <>
      {upholsteryRoles(s.model, type, !!p.noBase).map(([k, title]) => (
        <MaterialField
          key={k}
          s={s}
          title={title}
          value={type?.materials[k] ?? ''}
          testid={`${p.testid}-mat-${k}`}
          onPick={(id) => id && p.on(k, id)}
        />
      ))}
    </>
  );
}
