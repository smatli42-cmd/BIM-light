// Levý panel editoru šablony (schválená maketa var. A – panel se sekcemi): bez výběru celá šablona, s vybraným dílem
// jeho pole, při zkoušce rozsahů tabulka případů. Sekce jsou po jedné otevřené, souhrn je vidět i zavřený.
import { partUses, type CustomTemplate } from '@bim-light/core';
import { useEffect, useState } from 'preact/hooks';
import { askAi } from '../../ai/ai-actions.ts';
import { aiState } from '../../ai/ai-state.ts';
import { svgToPng } from '../../ai/svg-png.ts';
import type { Session } from '../../session/session.ts';
import {
  pickedPart,
  setTemplateUi,
  templateEvaluation,
  templateUi,
  type TplSection,
} from '../../session/template-editor.ts';
import { Icon } from '../icons/Icon.tsx';
import { Dropdown } from '../kit/Dropdown.tsx';
import { draftOfPart, draftPart } from './draft-of.ts';
import { FlexPanel } from './FlexPanel.tsx';
import { ItemSection } from './ItemSection.tsx';
import { MaterialsSection } from './MaterialsSection.tsx';
import { MeasuresSection } from './MeasuresSection.tsx';
import { Dots, PartPanel } from './PartPanel.tsx';
import { PartsSection } from './PartsSection.tsx';
import { RulesSection } from './RulesSection.tsx';
import { SectionRow } from './SectionRow.tsx';
import { TemplateMenu } from './TemplateMenu.tsx';
import { count, itemText, materialsText, measuresText, partsText, rulesText, templateUses } from './texts.ts';

interface Props {
  readonly s: Session;
  readonly t: CustomTemplate;
}

/** „Změnit slovy“: text pošle AI se šablonou; okno AI ukáže náhled změny (jako u skříně). */
function AskWords({ s, t }: Props) {
  const [text, setText] = useState('');
  const send = () => {
    const words = text.trim();
    if (!words) return;
    void askAi(s, `Šablona předmětu „${t.name}“ (id ${t.id}): ${words}`, { toPng: svgToPng });
    aiState(s).request++;
    setText('');
    s.changed();
  };
  return (
    <form class="tpl-words" onSubmit={(e) => (e.preventDefault(), send())}>
      <label for="tpl-ask">Změnit slovy</label>
      <input
        id="tpl-ask"
        data-testid="tpl-ask"
        autocomplete="off"
        placeholder={t.parts.length ? 'police níž, nohy kulaté' : 'stolek se čtyřmi nohami'}
        value={text}
        onInput={(e) => setText(e.currentTarget.value)}
      />
    </form>
  );
}

function Head({ s, t }: Props) {
  const uses = templateUses(s.model, t.id);
  // Díl nábytku nemá kusy v půdorysu, počítají se místa v nábytku.
  const n =
    uses.items.length +
    partUses(
      s.model,
      uses.types.map((x) => x.id),
    ).length;
  return (
    <header class="tpl-ph">
      <span class="tpl-hi">
        <Icon name="tpl" size={18} />
      </span>
      <div>
        <h4 data-testid="tpl-title">{t.name}</h4>
        <small data-testid="tpl-sub">
          {n ? `šablona · ${count(n, 'kus', 'kusy', 'kusů')} v projektu` : 'šablona · zatím bez kusů'}
        </small>
      </div>
      <Dropdown class="tpl-dots" testid="tpl-more" title="Další volby šablony" right button={<Dots />}>
        {(close) => <TemplateMenu s={s} t={t} close={close} prefix="tpl-menu" />}
      </Dropdown>
    </header>
  );
}

function Sections({ s, t }: Props) {
  const u = templateUi(t.id);
  const e = templateEvaluation(s, t);
  const badPart = t.parts.find((p) => p.id === draftPart(t));
  const row = (k: TplSection) => ({
    open: u.open === k,
    testid: `tpl-sec-${k}`,
    toggle: () => setTemplateUi(s, t.id, { open: u.open === k ? null : k, expanded: null }),
  });
  const bad = badPart && draftOfPart(t, badPart.id) ? `${badPart.name}: chyba ve vzorci` : null;
  return (
    <>
      <SectionRow {...row('measures')} icon="tpl-measure" title="Míry" sum={measuresText(t, e)}>
        <MeasuresSection s={s} t={t} />
      </SectionRow>
      <SectionRow {...row('parts')} icon="tpl-parts" title="Díly" sum={bad ?? partsText(t, e)} bad={!!bad}>
        <PartsSection s={s} t={t} />
      </SectionRow>
      <SectionRow {...row('materials')} icon="tpl-material" title="Materiály" sum={materialsText(s.model, t)}>
        <MaterialsSection s={s} t={t} />
      </SectionRow>
      <SectionRow
        {...row('rules')}
        icon="tpl-rule"
        title="Vztahy a kontroly"
        sum={rulesText(t, e)}
        bad={!!e.failed.length}
      >
        <RulesSection s={s} t={t} />
      </SectionRow>
      <SectionRow {...row('item')} icon="tpl-item" title="Předmět" sum={itemText(t)}>
        <ItemSection s={s} t={t} />
      </SectionRow>
    </>
  );
}

export function TemplatePanel({ s, t }: Props) {
  const part = pickedPart(t);
  // Jiný obsah panelu začíná nahoře (jako skupiny v editoru skříně).
  const top = templateUi(t.id).flex ? 'flex' : (part?.id ?? null);
  useEffect(() => document.querySelector('[data-testid="tpl-editor-props"]')?.scrollTo(0, 0), [top]);
  if (templateUi(t.id).flex) return <FlexPanel s={s} t={t} />;
  if (part) return <PartPanel key={part.id} s={s} t={t} p={part} />;
  return (
    <div class="tpl-panel" data-testid="tpl-panel">
      <Head s={s} t={t} />
      <AskWords s={s} t={t} />
      <Sections s={s} t={t} />
    </div>
  );
}
