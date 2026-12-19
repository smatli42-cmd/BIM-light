// Sdílení vlastní šablony předmětu souborem .json (navrh-p2b-sablony PS8, za přepínačem sablony-sdileni):
// Exportovat uloží vybranou šablonu (dotaz itemTemplate.export), Importovat ji načte (příkaz itemTemplate.import).
import { itemDefaults } from '../../session/item-defaults.ts';
import type { Session } from '../../session/session.ts';
import { openTemplateFile, saveTemplateFile } from '../../platform/template-file-browser.ts';

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

async function exportTemplate(s: Session, templateId: string) {
  const r = s.editor.query('itemTemplate.export', { templateId });
  if (!r.ok) return s.toast(r.error.message, 'bad');
  const { fileName, file } = r.data as { fileName: string; file: unknown };
  try {
    const name = await saveTemplateFile(fileName, JSON.stringify(file, null, 2));
    if (name) s.toast(`Šablona uložena do souboru ${name}. V jiném projektu: Předmět › Importovat šablonu…`);
  } catch (e) {
    s.toast(`Uložení šablony selhalo: ${message(e)}`, 'bad');
  }
}

async function importTemplate(s: Session) {
  let text: string | null;
  try {
    text = await openTemplateFile();
  } catch (e) {
    return s.toast(`Soubor nejde otevřít: ${message(e)}`, 'bad');
  }
  if (text === null) return;
  const r = s.run('itemTemplate.import', { file: text });
  const id = r.ok ? r.created[0] : undefined;
  if (!id) return;
  Object.assign(itemDefaults(s), { template: id, typeId: null });
  s.toast(`Šablona ${s.model.itemTemplates[id]?.name ?? ''} je v projektu – vyber ji a klikni do půdorysu.`);
  s.changed();
}

export function TemplateShare({ s, template }: { s: Session; template: string }) {
  const custom = s.model.itemTemplates[template] !== undefined;
  return (
    <div class="row">
      <button
        data-testid="item-template-export"
        disabled={!custom}
        title={custom ? 'Uloží vybranou vlastní šablonu jako .json' : 'Vyber vlastní šablonu'}
        onClick={() => void exportTemplate(s, template)}
      >
        Exportovat šablonu…
      </button>
      <button
        data-testid="item-template-import"
        title="Načte šablonu předmětu ze souboru .json"
        onClick={() => void importTemplate(s)}
      >
        Importovat šablonu…
      </button>
    </div>
  );
}
