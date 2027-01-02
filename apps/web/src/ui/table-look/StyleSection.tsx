// Styl tabulky: galerie náhledů (najetí myší ukáže styl na celé tabulce, klik ho použije), stav tabulky proti stylu
// a uložení. Vlastní styl jde přejmenovat a smazat, upravená předvolba vrátit do původní podoby.
import {
  DEFAULT_TABLE_STYLE,
  isOwnStyle,
  schedulesWithStyle,
  tableStyles,
  tableStyleSample,
  type TableStyle,
} from '@bim-light/core';
import { useMemo, useState } from 'preact/hooks';
import { Button } from '../kit/Button.tsx';
import { Input } from '../kit/Input.tsx';
import { PaperCanvas } from './PaperCanvas.tsx';
import type { Look } from './use-look.ts';

/** Ukázka je na míru okénka 62 px vysokého: menší tabulka se v něm vystředí. */
const MARGIN = 2;

function Tile({ l, style }: { l: Look; style: TableStyle }) {
  const { display } = l.s.model;
  const { drawing, box } = useMemo(() => tableStyleSample(l.s.model, style), [style, display]);
  const view = { x: -MARGIN, y: box.y - MARGIN, w: box.w + 2 * MARGIN, h: box.h + 2 * MARGIN };
  const own = l.s.model.schedules[l.def.id];
  const used = own?.look?.styleId ?? DEFAULT_TABLE_STYLE;
  const hover = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' || l.trial?.styleName === style.name) return;
    if (style.id === used && !own?.look?.over) l.showStyle(null);
    else l.showStyle(style);
  };
  return (
    <button
      type="button"
      class="tl-tile"
      aria-pressed={style.id === used}
      data-testid={`table-style-${style.id}`}
      onPointerEnter={hover}
      onClick={() => l.run('schedule.setStyle', { scheduleIds: [l.def.id], styleId: style.id })}
    >
      <span class="tl-sample" style={{ '--tl-ratio': view.w / view.h }}>
        <PaperCanvas drawing={drawing} pens={display.penTable} box={view} />
      </span>
      <span class="tl-tile-name">{style.name}</span>
    </button>
  );
}

const SHOWN = 4;
/** „místnosti, dveře a další 3“. */
function usedBy(l: Look): string {
  const names = schedulesWithStyle(l.m, l.base.id).map((d) => d.name);
  const more = names.length - SHOWN;
  return names.slice(0, SHOWN).join(', ') + (more > 0 ? ` a další ${more}` : '');
}

function stateText(l: Look, taken: boolean): string {
  if (taken) return 'Styl s tímto názvem už je, zvol jiný.';
  if (l.trial?.styleName) return `Náhled stylu ${l.trial.styleName}, kliknutím ho použiješ`;
  if (l.def.look?.over) return `Tabulka se liší od stylu ${l.base.name}`;
  return `Styl ${l.base.name} mají: ${usedBy(l)}`;
}

/** Název nového stylu, nebo nový název vlastního stylu. */
function NameForm(p: { value: string; save: (name: string) => boolean; close: () => void }) {
  const [name, setName] = useState(p.value);
  return (
    <form
      class="tl-inline tl-name"
      onSubmit={(e) => {
        e.preventDefault();
        if (name.trim() && p.save(name.trim())) p.close();
      }}
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return;
        e.stopPropagation();
        p.close();
      }}
    >
      <Input
        focusOnOpen
        data-testid="table-style-name"
        aria-label="Název stylu"
        placeholder="Název stylu"
        value={p.value}
        onInput={(e) => setName(e.currentTarget.value)}
        onChange={() => undefined}
      />
      <button type="submit" class="btn btn-sm" data-testid="table-style-name-save">
        Uložit
      </button>
    </form>
  );
}

/** Má název jiný styl? (příkaz ho odmítne taky, tady se to napíše k názvu) */
const nameTaken = (l: Look, name: string, rename: boolean) =>
  tableStyles(l.s.model).some(
    (s) => !(rename && s.id === l.base.id) && s.name.toLocaleLowerCase('cs') === name.toLocaleLowerCase('cs'),
  );

type Form = 'new' | 'rename' | null;

function StyleButtons({ l, form, open }: { l: Look; form: Form; open: (f: Form) => void }) {
  const over = !!l.s.model.schedules[l.def.id]?.look?.over;
  const fixed = l.base.id === DEFAULT_TABLE_STYLE;
  const toggle = (f: Form) => open(form === f ? null : f);
  return (
    <div class="tl-buttons">
      <Button
        small
        testid="table-style-save"
        disabled={!over || fixed}
        title={
          fixed
            ? 'Výchozí vzhled se nemění, ulož tabulku jako nový styl'
            : 'Změny této tabulky se projeví ve všech výkazech se stylem'
        }
        onClick={() => l.run('tableStyle.save', { scheduleId: l.def.id })}
      >
        Uložit do stylu
      </Button>
      <Button small testid="table-style-new" onClick={() => toggle('new')}>
        Jako nový…
      </Button>
      <Button
        small
        testid="table-style-revert"
        disabled={!over}
        title="Zahodí změny této tabulky"
        onClick={() => l.run('schedule.resetLook', { scheduleId: l.def.id })}
      >
        Vrátit
      </Button>
    </div>
  );
}

/** Jen u vlastního stylu a u předvolby upravené v projektu. */
function OwnButtons({ l, form, open }: { l: Look; form: Form; open: (f: Form) => void }) {
  const id = l.base.id;
  if (!l.s.model.tableStyles[id] || l.trial?.styleName) return null;
  const remove = () => l.run('tableStyle.delete', { styleId: id });
  if (!isOwnStyle(id))
    return (
      <div class="tl-buttons">
        <Button small testid="table-style-factory" title="Styl v podobě z programu" onClick={remove}>
          Původní podoba stylu
        </Button>
      </div>
    );
  return (
    <div class="tl-buttons">
      <Button small testid="table-style-rename" onClick={() => open(form === 'rename' ? null : 'rename')}>
        Přejmenovat…
      </Button>
      <Button
        small
        kind="danger"
        testid="table-style-delete"
        title="Výkazy s tímto stylem budou vypadat stejně, jen už na něm nebudou záviset"
        onClick={remove}
      >
        Smazat styl
      </Button>
    </div>
  );
}

export function StyleSection({ l }: { l: Look }) {
  const [form, setForm] = useState<Form>(null);
  const [taken, setTaken] = useState(false);
  const open = (f: Form) => {
    setForm(f);
    setTaken(false);
  };
  const save = (name: string) => {
    if (nameTaken(l, name, form === 'rename')) return (setTaken(true), false);
    return form === 'rename'
      ? l.run('tableStyle.update', { styleId: l.base.id, name })
      : l.run('tableStyle.create', { name, scheduleId: l.def.id });
  };
  return (
    <section>
      <h3>Styl</h3>
      <div
        class="tl-gallery"
        data-testid="table-style-gallery"
        onPointerLeave={() => l.trial && l.showStyle(null)}
      >
        {tableStyles(l.s.model).map((style) => (
          <Tile key={style.id} l={l} style={style} />
        ))}
      </div>
      <p class="tl-state" aria-live="polite" data-testid="table-style-state">
        {stateText(l, taken)}
      </p>
      <StyleButtons l={l} form={form} open={open} />
      <OwnButtons l={l} form={form} open={open} />
      {form && (
        <NameForm
          key={form}
          value={form === 'rename' ? l.base.name : ''}
          save={save}
          close={() => open(null)}
        />
      )}
    </section>
  );
}
