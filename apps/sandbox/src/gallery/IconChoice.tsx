// Výběr podoby BIM ikon v galerii ikon (připomínka uživatele 2026-12-01): u každé ikony klik na dnes / A / B /
// C / vlastní, vybraná je zvýrazněná; volba se pamatuje v prohlížeči (icon-choice.ts). Dole souhrn
// „Moje volba…“ a Kopírovat volbu (text i s SVG vlastních variant pro chat s koordinátorem).
import { useState } from 'preact/hooks';
import { IconShapes } from '../ui/icons/Icon.tsx';
import { svgToShapes } from '../ui/icons/icon-check.ts';
import { ICONS, type IconName } from '../ui/icons/paths.ts';
import { ICON_PROPOSALS, type IconVariant } from '../ui/icons/variants.ts';
import { CustomIconForm } from './CustomIconForm.tsx';
import { choiceSummary } from './choice-summary.ts';
import { OTHER_BIM_ICONS, withEntry, type IconChoice } from './icon-choice.ts';

interface RowProps {
  icon: IconName;
  title: string;
  problem?: string;
  variants: readonly IconVariant[];
  choice: IconChoice;
  set: (c: IconChoice) => void;
  /** Předpona testid, když je stejná ikona na stránce dvakrát (návrh k odsouhlasení). */
  idPrefix?: string;
}

/** Jedna možnost: 48, v tlačítku palety, 24 / 20 / 16 a tmavý proužek 24 / 16; klik ji vybere. */
function Option(p: {
  id: string;
  label: string;
  note: string;
  shapes: readonly string[];
  on: boolean;
  pick: () => void;
}) {
  return (
    <button class="ig-option" aria-pressed={p.on} data-testid={p.id} onClick={p.pick} title={p.note}>
      <span class="ig-option-icons">
        <IconShapes shapes={p.shapes} size={48} />
        <span class="ig-palette-btn">
          <IconShapes shapes={p.shapes} size={20} />
        </span>
        <IconShapes shapes={p.shapes} size={24} />
        <IconShapes shapes={p.shapes} size={20} />
        <IconShapes shapes={p.shapes} size={16} />
        <span class="ig-dark-chip">
          <IconShapes shapes={p.shapes} size={24} />
          <IconShapes shapes={p.shapes} size={16} />
        </span>
      </span>
      <strong>{p.label}</strong>
      <span class="muted">{p.note}</span>
    </button>
  );
}

export function ChoiceRow({ icon, title, problem, variants, choice, set, idPrefix = '' }: RowProps) {
  const [editing, setEditing] = useState(false);
  const picked = choice.picks[icon] ?? '';
  const custom = choice.custom[icon];
  const pick = (k: string) => set(withEntry(choice, 'picks', icon, picked === k ? '' : k));
  const all = [{ key: 'dnes', label: 'dnešní ikona', shapes: ICONS[icon] }, ...variants];
  if (custom) all.push({ key: 'vlastni', label: 'vložené SVG', shapes: svgToShapes(custom).shapes });
  return (
    <div class="ig-choice-row" data-testid={`${idPrefix}choice-${icon}`}>
      <h3>
        {title} {problem && <span class="muted">– {problem}</span>}
      </h3>
      <div class="ig-options">
        {all.map((v) => (
          <Option
            key={v.key}
            id={`${idPrefix}pick-${icon}-${v.key}`}
            label={v.key === 'vlastni' ? 'vlastní' : v.key}
            note={v.label}
            shapes={v.shapes}
            on={picked === v.key}
            pick={() => pick(v.key)}
          />
        ))}
        <button class="ig-add" data-testid={`${idPrefix}add-custom-${icon}`} onClick={() => setEditing(true)}>
          {custom ? 'Upravit vlastní…' : '+ Přidat vlastní'}
        </button>
      </div>
      {editing && (
        <CustomIconForm
          title={title}
          initial={custom ?? ''}
          onCancel={() => setEditing(false)}
          onSave={(svg) => {
            set(withEntry(withEntry(choice, 'custom', icon, svg), 'picks', icon, 'vlastni'));
            setEditing(false);
          }}
        />
      )}
      <NoteInput icon={icon} choice={choice} set={set} idPrefix={idPrefix} />
    </div>
  );
}

/** Poznámka k ikoně textem (např. „chci to jako v Arditu, ale…“). */
function NoteInput({ icon, choice, set, idPrefix }: Pick<RowProps, 'icon' | 'choice' | 'set' | 'idPrefix'>) {
  // Poznámky v Návrhu k odsouhlasení se ukládají zvlášť od poznámek prvního kola.
  const part = idPrefix ? 'draftNotes' : 'notes';
  return (
    <input
      class="ig-note"
      data-testid={`${idPrefix ?? ''}note-${icon}`}
      placeholder="Poznámka (např. chci to jako v Arditu, ale…)"
      value={choice[part][icon] ?? ''}
      onChange={(e) => set(withEntry(choice, part, icon, (e.currentTarget as HTMLInputElement).value))}
    />
  );
}

export function Summary({ choice }: { choice: IconChoice }) {
  const [copied, setCopied] = useState('');
  const text = choiceSummary(choice);
  const copy = () =>
    navigator.clipboard
      .writeText(text)
      .then(() => setCopied('Zkopírováno – vlož do chatu.'))
      .catch(() => setCopied('Kopírování nejde – označ text výše a zkopíruj Ctrl+C.'));
  return (
    <div class="ig-summary">
      <pre data-testid="icon-choice-summary">{text}</pre>
      <button class="primary" data-testid="icon-choice-copy" onClick={copy}>
        Kopírovat volbu
      </button>
      <span class="muted">{copied}</span>
    </div>
  );
}

/** První kolo výběru (A / B / C, vlastní SVG); volba sdílená s návrhem k odsouhlasení. */
export function IconChoiceSection({ choice, set }: { choice: IconChoice; set: (c: IconChoice) => void }) {
  return (
    <section class="ig-choice ig-choice-old" data-testid="icon-proposals">
      <h2>První kolo: varianty A / B / C a vlastní ikony</h2>
      <p class="ig-howto">
        Původní varianty a vlastní SVG. Volba je společná s návrhem nahoře (u jedné ikony platí poslední
        klik).
      </p>
      {ICON_PROPOSALS.map((p) => (
        <ChoiceRow
          key={p.icon}
          icon={p.icon}
          title={p.title}
          problem={p.problem}
          variants={p.variants}
          choice={choice}
          set={set}
        />
      ))}
      <h3 class="ig-others-head">Další ikony prvků – vlastní představa (nepovinné)</h3>
      {OTHER_BIM_ICONS.map(([icon, title]) => (
        <ChoiceRow key={icon} icon={icon} title={title} variants={[]} choice={choice} set={set} />
      ))}
    </section>
  );
}
