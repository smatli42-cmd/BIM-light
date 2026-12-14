// Spotřebič v přihrádce v editoru skříně (STAV-nabytek-spotrebice S2; za přepínačem spotrebice): který
// spotřebič v přihrádce stojí, hláška niky a vložení spotřebiče (item.place s host – stejně jako AI).
// Nabídka = typy spotřebičů s nikou v projektu, jinak šablony (typ se založí).
import { allApplianceFacts, ITEM_TEMPLATES, templateOf, type Cabinet, type GridPath } from '@bim-light/core';
import { flag } from '../../flags.ts';
import type { Session } from '../../session/session.ts';
import { Section } from '../infobox/Section.tsx';

const same = (a: readonly number[], b: readonly number[]) =>
  a.length === b.length && a.every((v, i) => v === b[i]);

/** Volby vložení: typy spotřebičů s nikou v projektu, pak šablony bez typu v projektu. */
function choices(s: Session): { value: string; label: string }[] {
  const types = Object.values(s.model.itemTypes).filter((t) => t.kind === 'appliance' && t.appliance?.niche);
  const used = new Set(types.map((t) => t.source.template));
  const tpls = ITEM_TEMPLATES.filter((k) => templateOf(k).appliance?.niche && !used.has(k));
  return [
    ...types.map((t) => ({ value: `type:${t.id}`, label: `${t.mark} ${t.name}` })),
    ...tpls.map((k) => ({ value: `tpl:${k}`, label: templateOf(k).name })),
  ];
}

export function SpaceAppliance({ s, c, path }: { s: Session; c: Cabinet; path: GridPath }) {
  if (!flag('spotrebice')) return null;
  const here = allApplianceFacts(s.model).filter(
    (f) => f.cabinetId === c.id && same(s.model.items[f.id]?.host?.path ?? [-1], path),
  );
  const place = (v: string) => {
    const host = { cabinetId: c.id, path };
    const [kind, id] = v.split(':') as [string, string];
    s.run('item.place', kind === 'type' ? { typeId: id, host } : { template: id, host });
  };
  return (
    <Section
      title="Spotřebič"
      info="Spotřebič v přihrádce jde se skříní; přihrádka nemá police, čelo žádné nebo integrované (myčka, lednice)."
    >
      {here.map((f) => (
        <div key={f.id} data-testid="space-appliance">
          <div>{`${f.mark} ${f.kind}`}</div>
          {f.nicheMessage && <p data-testid="space-appliance-niche">⚠{f.nicheMessage}</p>}
        </div>
      ))}
      {!here.length && (
        <label>
          Vložit spotřebič
          <select
            data-testid="space-appliance-place"
            value=""
            onChange={(e) => e.currentTarget.value && place(e.currentTarget.value)}
          >
            <option value="">– vyber –</option>
            {choices(s).map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
      )}
    </Section>
  );
}
