// Verze projektu v prohlížeči (sekce 17 a 17a): seznam s časem a druhem, návrat k předchozí verzi, úklid.
import type { ArchiveVersionInfo, VersionKind } from '@bim-light/core';
import { useEffect, useState } from 'preact/hooks';
import { browserArchive } from '../../platform/project-platform.ts';
import { flushAutosave, projectState } from '../../session/project.ts';
import type { Session } from '../../session/session.ts';
import { IconButton } from '../icons/Icon.tsx';
import { cleanupVersions, restoreVersion, versionTime } from './actions.ts';

const KIND: Record<VersionKind, string> = {
  auto: 'průběžná',
  manual: 'ruční uložení',
  original: 'před převodem na novou verzi',
  opened: 'otevřený soubor',
};

const kb = (n: number) => `${Math.max(1, Math.round((n * 2) / 1024))} kB`;

function Item({ v, head, restore }: { v: ArchiveVersionInfo; head: boolean; restore: () => void }) {
  return (
    <li class="sample" data-testid="version-item">
      <div>
        <strong>{versionTime(v.createdAt)}</strong> <span class="muted">{KIND[v.kind]}</span>
        <p class="muted">
          {v.label ?? ''} {kb(v.size)}
        </p>
      </div>
      {head ? (
        <span class="muted">aktuální</span>
      ) : (
        <button data-testid="version-restore" onClick={restore}>
          Vrátit se k této verzi
        </button>
      )}
    </li>
  );
}

/** Verze projektu (po uložení rozpracované změny) a funkce pro nové načtení. */
function useVersions(s: Session, key: string) {
  const [list, setList] = useState<ArchiveVersionInfo[] | null>(null);
  const reload = () =>
    void flushAutosave(s, browserArchive)
      .then(() => browserArchive.versions(key))
      .then(setList)
      .catch(() => setList([]));
  useEffect(reload, []);
  return [list, reload] as const;
}

export function VersionsDialog({ s, onClose }: { s: Session; onClose: () => void }) {
  const key = projectState(s).key;
  const [list, reload] = useVersions(s, key);
  const head = list?.[0]?.id;
  return (
    <div class="dialog-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        class="dialog samples-dialog panel"
        role="dialog"
        aria-label="Verze v prohlížeči"
        data-testid="versions-dialog"
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === 'Escape') onClose();
        }}
      >
        <div class="find-head">
          <strong>Verze v prohlížeči</strong>
          <span class="muted">Průběžné verze: posledních {browserArchive.keep}; ruční uložení všechna.</span>
          <IconButton icon="close" label="Zavřít" onClick={onClose} />
        </div>
        <div class="samples-body">
          {list === null && <p class="muted">Načítám…</p>}
          {list?.length === 0 && <p class="muted">Projekt zatím nemá žádnou verzi v prohlížeči.</p>}
          <ul class="samples">
            {list?.map((v) => (
              <Item
                key={v.id}
                v={v}
                head={v.id === head}
                restore={() => (onClose(), void restoreVersion(s, v.id))}
              />
            ))}
          </ul>
          <button
            data-testid="versions-cleanup"
            title="Nechá jen 3 nejnovější průběžné verze; ruční uložení zůstanou"
            onClick={() => void cleanupVersions(s, key).then(reload)}
          >
            Uklidit staré verze
          </button>
        </div>
      </div>
    </div>
  );
}
