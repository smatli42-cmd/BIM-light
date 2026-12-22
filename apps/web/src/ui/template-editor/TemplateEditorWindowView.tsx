// Editor vlastní šablony předmětu v pracovním okně (PS6, schválená maketa var. A): vlevo panel se sekcemi, záhlaví,
// uprostřed velký pohled s kótami a vpravo tři malé (Půdorys / Zepředu / Z boku / 3D) – klik je prohodí. Kostra je
// okno editoru skříně; změny jdou příkazy itemTemplate.* jako přes AI.
import type { CustomTemplate } from '@bim-light/core';
import type { Session } from '../../session/session.ts';
import { setTemplateUi, templateUi, type TplViewKind } from '../../session/template-editor.ts';
import { activate } from '../../session/windows.ts';
import { Splitter } from '../layout/Splitter.tsx';
import { Toasts } from '../Overlays.tsx';
import { useTemplateKeys } from './template-keys.ts';
import { Template3D, TemplateMini3D } from './Template3D.tsx';
import { TemplateHead, VIEW_LABEL } from './TemplateHead.tsx';
import { TemplatePanel } from './TemplatePanel.tsx';
import { SmallView, TemplateStage } from './TemplateStage.tsx';
import '../../styles/cabinet-atyp.css';
import '../../styles/cabinet-window.css';
import '../../styles/template-editor.css';
import '../../styles/template-fields.css';
import '../../styles/template-measures.css';
import '../../styles/template-formula.css';
import '../../styles/template-rules.css';
import '../../styles/template-menus.css';
import '../../styles/template-stage.css';

const ALL: readonly TplViewKind[] = ['plan', 'front', 'side', '3d'];

function Thumb({ s, t, kind }: { s: Session; t: CustomTemplate; kind: TplViewKind }) {
  return (
    <button
      type="button"
      class="cab-thumb"
      data-testid={`tpl-small-${kind}`}
      title={`${VIEW_LABEL[kind]} do velkého okna`}
      onClick={() => setTemplateUi(s, t.id, { view: kind, editing: null })}
    >
      <span class="cab-thumb-name">{VIEW_LABEL[kind]}</span>
      <span class="cab-thumb-pic">
        {kind === '3d' ? <TemplateMini3D s={s} t={t} /> : <SmallView s={s} t={t} view={kind} />}
      </span>
    </button>
  );
}

export function TemplateEditorWindowView(p: { s: Session; index: number; t: CustomTemplate; cls: string }) {
  const { s, index, t } = p;
  useTemplateKeys(s, index, t.id);
  const { view } = templateUi(t.id);
  const suffix = index === s.active ? '' : '-passive';
  return (
    <section class={`${p.cls} cab-r7 tpl-editor`} data-testid={`window${suffix}`}>
      {!suffix && (
        <aside class="cab-editor-props panel cab-r7-panel" data-testid="tpl-editor-props">
          <TemplatePanel s={s} t={t} />
        </aside>
      )}
      {!suffix && <Splitter panel="cabinet" dir={1} />}
      <div class="cab-r7-main">
        <TemplateHead s={s} t={t} index={index} suffix={suffix} />
        <main class="cab-stage-row" onMouseDown={() => activate(s, index)}>
          <div class="cab-stage" data-testid="tpl-stage">
            {view === '3d' ? (
              <Template3D s={s} t={t} win={index} />
            ) : (
              <TemplateStage key={view} s={s} t={t} view={view} win={index} />
            )}
          </div>
          <div class="cab-thumbs">
            {ALL.filter((k) => k !== view).map((k) => (
              <Thumb key={k} s={s} t={t} kind={k} />
            ))}
          </div>
        </main>
        {!suffix && <Toasts s={s} />}
      </div>
    </section>
  );
}
