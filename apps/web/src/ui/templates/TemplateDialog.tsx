// Společný rámeček dialogů šablon (Nový ze šablony, Uložit jako šablonu, Šablony…, Převzít nastavení):
// malá kostra okna z kit/Dialog.tsx (revize rozhraní R1) – hlavička, obsah, patička s tlačítky.
import type { ComponentChildren } from 'preact';
import { Dialog } from '../kit/Dialog.tsx';

export function TemplateDialog(p: {
  title: string;
  note?: string;
  testid: string;
  onClose: () => void;
  /** Formulář: Enter potvrdí a klik mimo okno ho nezahodí. */
  form?: boolean;
  footStart?: ComponentChildren;
  footEnd?: ComponentChildren;
  children: ComponentChildren;
}) {
  return (
    <Dialog
      title={p.title}
      note={p.note}
      testid={p.testid}
      size="sm"
      class="template-dialog"
      onClose={p.onClose}
      modal={p.form === true}
      enter={p.form ? 'field' : undefined}
      footStart={p.footStart}
      footEnd={p.footEnd}
    >
      {p.children}
    </Dialog>
  );
}
