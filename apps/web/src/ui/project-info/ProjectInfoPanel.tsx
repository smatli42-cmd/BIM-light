// Sekce pravého panelu ⌂ Informace o projektu (návrh výkresových listů 3.2, etapa V1; vzor panel Arditu
// „Informace o projektu“ a Archicad Project Info): sbalitelné skupiny, popisek vlevo, pole vpravo, + Přidat pole
// a kancelářský standard (uložit / načíst JSON). Data a pravidla jsou v jádře (project-info), UI volá příkazy.
import { flag } from '../../flags.ts';
import { INFO_GROUPS, infoGroups, type InfoGroupKey } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { Section } from '../infobox/Section.tsx';
import { InfoField } from './InfoField.tsx';
import { loadInfoStandard, saveInfoStandard } from './info-standard.ts';

/** Nový název vlastního pole, který v projektu ještě není („Nové pole“, „Nové pole 2“…). */
function freeLabel(s: Session): string {
  const used = new Set((s.model.project.info?.custom ?? []).map((c) => c.label));
  for (let i = 1; ; i++) {
    const label = i === 1 ? 'Nové pole' : `Nové pole ${i}`;
    if (!used.has(label)) return label;
  }
}

function addField(s: Session, group: InfoGroupKey) {
  const r = s.run('project.addInfoField', { label: freeLabel(s), group });
  const key = r.ok ? r.created?.[0] : undefined;
  if (key)
    requestAnimationFrame(() =>
      document.querySelector<HTMLInputElement>(`[data-testid="pi-label-${key}"]`)?.select(),
    );
}

export function ProjectInfoPanel({ s }: { s: Session }) {
  const groups = infoGroups(s.model);
  return (
    <section class="project-info" data-testid="project-info">
      <span class="row">
        <button
          data-testid="pi-standard-save"
          title="Kancelář, projektanti a vlastník do souboru JSON"
          onClick={() => saveInfoStandard(s)}
        >
          Uložit jako standard…
        </button>
        <button
          data-testid="pi-standard-load"
          title="Nahradí kancelář, projektanty a vlastníka ze souboru"
          onClick={() => void loadInfoStandard(s)}
        >
          Načíst ze standardu…
        </button>
      </span>
      {groups.map((g) => {
        const custom = g.fields.filter((f) => f.custom);
        return (
          <Section
            key={g.key}
            title={g.label}
            info={INFO_GROUPS.find((x) => x.key === g.key)?.help ?? ''}
            testid={`pi-group-${g.key}`}
          >
            {g.fields
              .filter((f) => f.kind !== 'image' || flag('v3'))
              .map((f) => (
                <InfoField
                  key={f.key}
                  s={s}
                  f={f}
                  first={custom[0]?.key === f.key}
                  last={custom.at(-1)?.key === f.key}
                />
              ))}
            <button class="pi-add" data-testid={`pi-add-${g.key}`} onClick={() => addField(s, g.key)}>
              + Přidat pole
            </button>
          </Section>
        );
      })}
    </section>
  );
}
