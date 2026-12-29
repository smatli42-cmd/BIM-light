// Dialog „Co se změní“ (maketa docs/maketa-moje-atypy.md bod 8, A5b-2): náhled Ve výkresu vN → V knihovně vM se
// změněnými kusy oranžově, seznam změn z dotazu atypLibrary.diff, varování při změně šířky, řádek „Zůstane: …“
// a zaškrtávátko „Aktualizovat i další K kopie ve výkresu“ (příkaz atypLibrary.update {ids}).
import type { AtypEntry, AtypLibraryLink, Id } from '@bim-light/core';
import { useMemo, useState } from 'preact/hooks';
import { libraryEntry, packForLibrary } from '../../session/atyp-library.ts';
import { linkCopies, linkDiff, updateCopies } from '../../session/atyp-link.ts';
import type { Session } from '../../session/session.ts';
import { Dialog } from '../kit/Dialog.tsx';
import { FurniturePreview } from '../library/furniture/FurniturePreview.tsx';

interface Props {
  s: Session;
  id: Id;
  link: AtypLibraryLink;
  onClose: () => void;
}

function useCurrent(s: Session, id: Id, link: AtypLibraryLink): AtypEntry | null {
  return useMemo(() => {
    const p = packForLibrary(s, id);
    if (!p) return null;
    const meta = { id: link.itemId, name: link.name, version: link.version, savedAt: '' };
    return { format: 'bim-light-atyp', ...meta, kind: p.kind, package: p.pkg } as unknown as AtypEntry;
  }, [s, id, link]);
}

export function ChangesDialog({ s, id, link, onClose }: Props) {
  const lib = libraryEntry(s, link.itemId);
  const d = useMemo(() => linkDiff(s, id, link.itemId), [s, id, link]);
  const now = useCurrent(s, id, link);
  const others = linkCopies(s, link.itemId).filter(
    (c) => c.id !== id && !c.edited && c.version < (lib?.version ?? 0),
  );
  const [all, setAll] = useState(true);
  if (!d || !lib || !now) return null;
  const go = () => {
    const ids = [id, ...(all ? others.map((c) => c.id) : [])];
    if (updateCopies(s, ids, link.itemId)) onClose();
  };
  const foot = (
    <>
      <button type="button" class="btn" onClick={onClose}>
        Zrušit
      </button>
      <button type="button" class="btn primary" data-testid="changes-update" onClick={go}>
        Aktualizovat
      </button>
    </>
  );
  return (
    <Dialog
      title="Co se změní"
      testid="changes"
      size="md"
      modal
      enter="outside"
      onClose={onClose}
      footEnd={foot}
    >
      <div class="changes-previews">
        <figure>
          <FurniturePreview entry={now} view="3d" />
          <figcaption>Ve výkresu v{d.from}</figcaption>
        </figure>
        <span>→</span>
        <figure>
          <FurniturePreview entry={lib} view="3d" changed={d.changed} />
          <figcaption>V knihovně v{d.to}</figcaption>
        </figure>
      </div>
      <ul class="changes-list" data-testid="changes-list">
        {d.changes.map((c, i) => (
          <li key={i} class={c.kind}>
            {c.text}
          </li>
        ))}
        {!d.changes.length && <li class="muted">Obsah se nemění, jen číslo verze.</li>}
      </ul>
      <p class="muted">Zůstane: {d.keeps}</p>
      {others.length > 0 && (
        <label>
          <input type="checkbox" checked={all} onChange={(e) => setAll(e.currentTarget.checked)} />{' '}
          Aktualizovat i další {others.length} {others.length === 1 ? 'kopii' : 'kopie'} ve výkresu
        </label>
      )}
    </Dialog>
  );
}
