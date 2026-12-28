// Náhled šablony pod seznamem (návrh šablon a pohledů 4.2): styly, podlaží, uložené pohledy, počet typů.
import { summarizeTemplate } from '@bim-light/core';
import { useEffect, useState } from 'preact/hooks';
import { loadTemplate } from './actions.ts';

type Preview = ReturnType<typeof summarizeTemplate> | { error: string } | null;

export function TemplatePreview({ id }: { id: string }) {
  const [p, setP] = useState<Preview>(null);
  useEffect(() => {
    let live = true;
    setP(null);
    // Vestavěná ukázková šablona se staví z receptu – náhled až po vykreslení dialogu.
    const t = setTimeout(
      () =>
        void loadTemplate(id).then(
          (r) => live && setP(r.ok ? summarizeTemplate(r.template.project) : { error: r.error }),
        ),
      0,
    );
    return () => ((live = false), clearTimeout(t));
  }, [id]);
  if (!p) return <p class="muted template-preview">Načítám náhled…</p>;
  if ('error' in p) return <p class="template-preview bad">{p.error}</p>;
  return (
    <dl class="template-preview" data-testid="template-preview">
      <dt>Styly</dt>
      <dd>{p.styles.join(', ')}</dd>
      <dt>Podlaží</dt>
      <dd>{p.storeys.join(', ')}</dd>
      <dt>Uložené pohledy</dt>
      <dd>{p.views}</dd>
      <dt>Typy / materiály</dt>
      <dd>
        {p.types} / {p.materials}
      </dd>
      <dt>Značky 2D / razítka</dt>
      <dd>
        {p.symbols} / {p.titleBlocks}
      </dd>
      {p.sheets > 0 && (
        <>
          <dt>Výkresové listy</dt>
          <dd>{p.sheets}</dd>
        </>
      )}
      {p.elements > 0 && (
        <>
          <dt>Prvky</dt>
          <dd>{p.elements}</dd>
        </>
      )}
    </dl>
  );
}
