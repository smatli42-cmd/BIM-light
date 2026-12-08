// Společný rámeček dialogů šablon (Nový ze šablony, Uložit jako šablonu, Šablony…): stejný vzhled jako Verze.
import type { ComponentChildren } from 'preact';
import { IconButton } from '../icons/Icon.tsx';

export function TemplateDialog(p: {
  title: string;
  note?: string;
  testid: string;
  onClose: () => void;
  children: ComponentChildren;
}) {
  return (
    <div class="dialog-back" onMouseDown={(e) => e.target === e.currentTarget && p.onClose()}>
      <div
        class="dialog samples-dialog panel template-dialog"
        role="dialog"
        aria-label={p.title}
        data-testid={p.testid}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === 'Escape') p.onClose();
        }}
      >
        <div class="find-head">
          <strong>{p.title}</strong>
          {p.note && <span class="muted">{p.note}</span>}
          <IconButton icon="close" label="Zavřít" onClick={p.onClose} />
        </div>
        <div class="samples-body">{p.children}</div>
      </div>
    </div>
  );
}
