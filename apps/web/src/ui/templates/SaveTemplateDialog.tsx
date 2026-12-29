// Soubor › Uložit jako šablonu… (návrh šablon a pohledů 4.2): název, popis, části podle tabulky 4.1, nová šablona
// nebo přepsat uloženou (nová verze, stejné id – tak se šablona „upravuje“: Nový z ní, změnit, uložit zpět),
// nastavit jako výchozí. Projekt se mění jen tím, že na přání přibere uložené věci z prohlížeče (SB9).
import { DEFAULT_TEMPLATE_PARTS, type TemplateParts } from '@bim-light/core';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Session } from '../../session/session.ts';
import { browserOnlyAtyps } from '../../session/atyp-library.ts';
import { browserOnlyPresets } from '../../session/ceiling-presets.ts';
import { useAtypLibrary } from '../atyp-library/use-library.ts';
import { saveAsTemplate, templateRows, type TemplateRow } from './actions.ts';
import { TemplateDialog } from './TemplateDialog.tsx';
import { Button } from '../kit/Button.tsx';

const PARTS: readonly (readonly [keyof TemplateParts, string])[] = [
  ['storeys', 'Budova a všechna podlaží (jinak jen podlaží ±0,000)'],
  ['views', 'Uložené pohledy'],
  ['sheets', 'Výkresové listy (prázdné, s razítkem)'],
  ['elements', 'Včetně prvků (razítko, typický detail)'],
];

interface PartsProps {
  parts: TemplateParts;
  set: (p: TemplateParts) => void;
  /** Kolik uložených věcí má jen prohlížeč a zda je vzít. */
  here: number;
  library: boolean;
  setLibrary: (v: boolean) => void;
}

function PartsBox({ parts, set, here, library, setLibrary }: PartsProps) {
  return (
    <fieldset class="template-parts">
      <legend>Co šablona ponese</legend>
      <span class="muted">
        Vždy: styly, vrstvy a kombinace, pera, významy čar, šrafy, typy, skladby, materiály, značky 2D,
        razítka, Moje atypy a předlohy podhledů z projektu a údaje kanceláře. Nikdy: údaje klienta a stavby.
      </span>
      {PARTS.map(([k, label]) => (
        <label key={k} class="template-check">
          <input
            type="checkbox"
            data-testid={`template-part-${k}`}
            checked={parts[k] || (k === 'sheets' && parts.elements)}
            disabled={k === 'sheets' && parts.elements}
            onChange={(e) => set({ ...parts, [k]: e.currentTarget.checked })}
          />
          <span>{label}</span>
        </label>
      ))}
      {here > 0 && (
        <label class="template-check">
          <input
            type="checkbox"
            data-testid="template-library"
            checked={library}
            onChange={(e) => setLibrary(e.currentTarget.checked)}
          />
          <span>
            Moje atypy a předlohy podhledů, které jsou jen v tomto prohlížeči ({here}); přidají se i do
            projektu
          </span>
        </label>
      )}
    </fieldset>
  );
}

/** Stav formuláře; projekt ze šablony uložené v prohlížeči předvybere „přepsat ji“ (nová verze). */
function useSaveForm(s: Session) {
  const ref = s.model.project.templateRef;
  const [saved, setSaved] = useState<TemplateRow[]>([]);
  const [replaceId, setReplaceId] = useState('');
  const [name, setName] = useState(s.model.project.name);
  /** Název nebo popis napsaný dřív, než se načetl seznam šablon, předvýběr nepřepíše. */
  const typed = useRef(false);
  const [description, setDescription] = useState('');
  const [parts, setParts] = useState<TemplateParts>(DEFAULT_TEMPLATE_PARTS);
  const [makeDefault, setMakeDefault] = useState(false);
  const [library, setLibrary] = useState(true);
  function pickReplace(id: string, rows = saved) {
    setReplaceId(id);
    const r = rows.find((x) => x.id === id);
    if (!r) return;
    setName(r.name);
    setDescription(r.description);
  }
  useEffect(
    () =>
      void templateRows().then((rows) => {
        const own = rows.filter((r) => !r.builtin && !r.broken);
        setSaved(own);
        if (!ref || !own.some((r) => r.id === ref.id)) return;
        if (typed.current) setReplaceId(ref.id);
        else pickReplace(ref.id, own);
      }),
    [],
  );
  return {
    saved,
    pickReplace,
    form: { name, description, parts, replaceId, makeDefault, library },
    set: {
      setName: (v: string) => ((typed.current = true), setName(v)),
      setDescription: (v: string) => ((typed.current = true), setDescription(v)),
      setParts,
      setMakeDefault,
      setLibrary,
    },
  };
}

function ReplaceSelect(p: { saved: TemplateRow[]; value: string; pick: (id: string) => void }) {
  return (
    <label class="template-field">
      Uložit jako{' '}
      <select data-testid="template-replace" value={p.value} onChange={(e) => p.pick(e.currentTarget.value)}>
        <option value="">novou šablonu</option>
        {p.saved.map((r) => (
          <option key={r.id} value={r.id}>
            přepsat „{r.name}“ (verze {r.version} → {r.version + 1})
          </option>
        ))}
      </select>
    </label>
  );
}

/** Dvojklik na Uložit by šablonu uložil dvakrát; po chybě (`write` vrátí null) jde zkusit znovu. */
function useSaveOnce(write: () => Promise<string | null>, done: () => void) {
  const saving = useRef(false);
  return async () => {
    if (saving.current) return;
    saving.current = true;
    if (await write()) done();
    else saving.current = false;
  };
}

export function SaveTemplateDialog({ s, onClose }: { s: Session; onClose: () => void }) {
  useAtypLibrary(s);
  const { saved, pickReplace, form, set } = useSaveForm(s);
  const save = useSaveOnce(() => saveAsTemplate(s, form), onClose);
  return (
    <TemplateDialog
      title="Uložit jako šablonu"
      note="nastavení projektu pro všechny budoucí projekty"
      testid="save-template-dialog"
      onClose={onClose}
      form
      footEnd={
        <>
          <Button onClick={onClose}>Zrušit</Button>
          <Button
            kind="primary"
            testid="template-save"
            disabled={!form.name.trim()}
            onClick={() => void save()}
          >
            Uložit šablonu
          </Button>
        </>
      }
    >
      <ReplaceSelect saved={saved} value={form.replaceId} pick={pickReplace} />
      <label class="template-field">
        Název{' '}
        <input
          data-testid="template-name"
          value={form.name}
          onInput={(e) => set.setName(e.currentTarget.value)}
        />
      </label>
      <label class="template-field">
        Popis <input value={form.description} onInput={(e) => set.setDescription(e.currentTarget.value)} />
      </label>
      <PartsBox
        parts={form.parts}
        set={set.setParts}
        here={browserOnlyAtyps(s).length + browserOnlyPresets(s).length}
        library={form.library}
        setLibrary={set.setLibrary}
      />
      <label class="template-check">
        <input
          type="checkbox"
          data-testid="template-default"
          checked={form.makeDefault}
          onChange={(e) => set.setMakeDefault(e.currentTarget.checked)}
        />
        <span>Nastavit jako výchozí šablonu (Soubor › Nový ji předvybere)</span>
      </label>
    </TemplateDialog>
  );
}
