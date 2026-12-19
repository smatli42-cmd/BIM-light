// Spotřebič v přihrádce v editoru skříně (STAV-nabytek-spotrebice S2): který
// spotřebič v přihrádce stojí, hláška niky a vložení spotřebiče (item.place s mount slot – stejně jako AI).
// Nabídka = typy spotřebičů s nikou v projektu, jinak šablony (typ se založí).
import {
  allApplianceFacts,
  ITEM_TEMPLATES,
  slotOf,
  sourceKey,
  templateOf,
  type Cabinet,
  type GridPath,
  type Item,
} from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Select, Sub } from '../cabinet-panel/fields.tsx';

const slotPath = (it: Item | undefined) => (it ? slotOf(it)?.path : undefined);

const same = (a: readonly number[], b: readonly number[]) =>
  a.length === b.length && a.every((v, i) => v === b[i]);

/** Volby vložení: typy spotřebičů s nikou v projektu, pak šablony bez typu v projektu. */
function choices(s: Session): (readonly [string, string])[] {
  const types = Object.values(s.model.itemTypes).filter(
    (t) => t.function === 'appliance' && t.appliance?.niche,
  );
  const used = new Set<string>(types.map((t) => sourceKey(t.source)));
  const tpls = ITEM_TEMPLATES.filter((k) => templateOf(k).appliance?.niche && !used.has(k));
  return [
    ...types.map((t) => [`type:${t.id}`, `${t.mark} ${t.name}`] as const),
    ...tpls.map((k) => [`tpl:${k}`, templateOf(k).name] as const),
  ];
}

export function SpaceAppliance({ s, c, path }: { s: Session; c: Cabinet; path: GridPath }) {
  const here = allApplianceFacts(s.model).filter(
    (f) => f.cabinetId === c.id && same(slotPath(s.model.items[f.id]) ?? [-1], path),
  );
  const place = (v: string) => {
    const mount = { kind: 'slot', cabinetId: c.id, path };
    const [kind, id] = v.split(':') as [string, string];
    s.run('item.place', kind === 'type' ? { typeId: id, mount } : { template: id, mount });
  };
  return (
    <>
      <Sub>Spotřebič</Sub>
      {here.map((f) => (
        <div key={f.id} data-testid="space-appliance">
          <div>{`${f.mark} ${f.kind}`}</div>
          {f.nicheMessage && <p data-testid="space-appliance-niche">⚠{f.nicheMessage}</p>}
        </div>
      ))}
      {!here.length && (
        <Select
          label="Vložit spotřebič do přihrádky"
          testid="space-appliance-place"
          value=""
          items={[['', '– vyber –'], ...choices(s)]}
          on={(v) => v && place(v)}
        />
      )}
    </>
  );
}
