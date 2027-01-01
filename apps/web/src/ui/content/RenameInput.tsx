// Přejmenování v seznamu (připomínka k V2-4): pole místo řádku, Enter nebo opuštění zapíše, Esc zruší.
// Stejné chování jako přejmenování řezu a podlaží v Obsahu; zápis dělá volající příkazem z registru (Zpět).
import { useEffect, useRef } from 'preact/hooks';

export function RenameInput(p: {
  value: string;
  testid: string;
  onCommit: (name: string) => void;
  /** Co udělá vymazaný název; bez toho se nezmění nic. */
  onEmpty?: (() => void) | undefined;
  done: () => void;
  /** Celý název označený: psaní ho rovnou nahradí (nový výkres). */
  select?: boolean;
}) {
  // Esc zavře pole bez změny; blur při zavření pak už nic nezapíše.
  const closed = useRef(false);
  const field = useRef<HTMLInputElement | null>(null);
  useEffect(() => {
    if (p.select) field.current?.select();
  }, []);
  const close = () => {
    closed.current = true;
    p.done();
  };
  const commit = (name: string) => {
    if (closed.current) return;
    if (!name.trim()) p.onEmpty?.();
    else if (name.trim() !== p.value) p.onCommit(name.trim());
    close();
  };
  return (
    <input
      data-testid={p.testid}
      class="content-rename"
      defaultValue={p.value}
      ref={(el) => {
        field.current = el;
        el?.focus();
      }}
      onBlur={(e) => commit(e.currentTarget.value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') commit(e.currentTarget.value);
        if (e.key === 'Escape') close();
        e.stopPropagation();
      }}
    />
  );
}

/** F2 na řádku = přejmenovat (Windows, Revit, Archicad). */
export const isRenameKey = (e: KeyboardEvent) => e.key === 'F2';
