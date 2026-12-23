// Okno exportu do PDF (Soubor › Exportovat PDF…, tlačítko na výkresu). Zavření okna běžící export nezruší.
import type { Session } from '../../session/session.ts';
import { closePdfExport, pdfState } from '../../session/pdf-export.ts';
import { Dialog } from '../kit/Dialog.tsx';
import { useSession } from '../use-session.ts';
import { PdfExportPanel } from './PdfExportPanel.tsx';

export function PdfExportDialog({ s }: { s: Session }) {
  useSession(s);
  if (!pdfState(s).open) return null;
  return (
    <Dialog
      title="Export výkresů do PDF"
      testid="pdf-dialog"
      class="pdf-dialog"
      closeTestid="pdf-close"
      onClose={() => closePdfExport(s)}
    >
      <PdfExportPanel s={s} />
    </Dialog>
  );
}
