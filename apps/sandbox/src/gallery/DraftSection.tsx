// Návrh BIM ikon k odsouhlasení (volba uživatele 2026-12-01): u každé ikony dnes vs. návrh N1 a obměny N2, N3,
// výběr klikem a poznámka jako v prvním kole; vedle sebe celá paleta nástrojů dnes a s návrhem. Ikony
// v programu se nemění (drafts.ts jen pro galerii); po souhlasu uživatele se přenesou do paths.ts.
import { IconShapes } from '../ui/icons/Icon.tsx';
import { ICON_DRAFTS } from '../ui/icons/drafts.ts';
import { ICONS, type IconName } from '../ui/icons/paths.ts';
import { PALETTE } from '../ui/layout/tool-defs.ts';
import { ChoiceRow, Summary } from './IconChoice.tsx';
import type { IconChoice } from './icon-choice.ts';

/** Tvary ikony v paletě s návrhem: vybraná obměna N1–N3, jinak N1; ikony bez návrhu jako dnes. */
export function draftShapes(icon: IconName, choice: IconChoice): readonly string[] {
  const d = ICON_DRAFTS.find((x) => x.icon === icon);
  if (!d) return ICONS[icon];
  const picked = choice.picks[icon];
  if (picked === 'dnes') return ICONS[icon];
  return (d.variants.find((v) => v.key === picked) ?? d.variants[0])?.shapes ?? ICONS[icon];
}

function PaletteColumn(p: { title: string; testid: string; shapes: (icon: IconName) => readonly string[] }) {
  return (
    <div class="ig-palette-col" data-testid={p.testid}>
      <strong>{p.title}</strong>
      {PALETTE.map((group, i) => (
        <div key={i} class="ig-palette-group">
          {group.map((d) => (
            <span key={d.tool} class="ig-palette-btn" title={d.label ?? d.tool}>
              <IconShapes shapes={p.shapes(d.icon)} size={20} />
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}

/** Celá paleta nástrojů C vedle sebe: dnes a s návrhem, světle i tmavě (jsou vidět rozdíly mezi ikonami). */
function PalettePreview({ choice }: { choice: IconChoice }) {
  const now = (icon: IconName) => ICONS[icon];
  const draft = (icon: IconName) => draftShapes(icon, choice);
  return (
    <div class="ig-palettes">
      {(['light', 'dark'] as const).map((t) => (
        <div key={t} class={`ig-palette-pair ig-preview ${t}`}>
          <PaletteColumn title="dnes" testid={`palette-now-${t}`} shapes={now} />
          <PaletteColumn title="návrh" testid={`palette-draft-${t}`} shapes={draft} />
        </div>
      ))}
    </div>
  );
}

export function DraftSection({ choice, set }: { choice: IconChoice; set: (c: IconChoice) => void }) {
  return (
    <section class="ig-choice ig-draft" data-testid="icon-drafts">
      <h2>Návrh k odsouhlasení</h2>
      <p class="ig-howto">
        Ikony nakreslené podle tvé volby a poznámek. U každé je dnešní ikona, návrh N1 a dvě obměny N2 a N3 –
        klikni na tu, kterou chceš (bez kliku platí N1), případně napiš poznámku. Vpravo je celá paleta
        nástrojů dnes a s návrhem. Nakonec dole <strong>Kopírovat volbu</strong> a vlož do chatu; ikony v
        programu se přepnou až po tvém souhlasu.
      </p>
      <div class="ig-draft-body">
        <div class="ig-draft-rows">
          {ICON_DRAFTS.map((d) => (
            <ChoiceRow
              key={d.icon}
              icon={d.icon}
              title={d.title}
              problem={d.problem}
              variants={d.variants}
              choice={choice}
              set={set}
              idPrefix="draft-"
            />
          ))}
        </div>
        <PalettePreview choice={choice} />
      </div>
      <Summary choice={choice} />
    </section>
  );
}
