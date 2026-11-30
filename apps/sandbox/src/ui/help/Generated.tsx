// Generované části nápovědy (návrh nápovědy 4.1): přehled příkazů z registru, klávesy z jedné tabulky
// a obsah nápovědy ze stránek. Vkládají se do markdownu řádkem `<!-- generuje: prikazy Stěna -->`.
import { commandOverview, queryOverview, type CommandRegistry, type HelpCommand } from '@bim-light/core';
import { KEY_TABLE, keyLabel, type KeyContext } from '../../keys/key-table.ts';
import { HOME_PAGE, pageSections } from '../../help/pages.ts';
import type { HelpLinks } from './Markdown.tsx';

function Params({ c }: { c: HelpCommand }) {
  if (!c.params.length) return null;
  return (
    <details class="help-params">
      <summary>Parametry (pro AI)</summary>
      <ul>
        {c.params.map((p) => (
          <li key={p.name}>
            <code>{p.name}</code> <span class="muted">{p.type}</span>
            {p.required ? ' · povinný' : ''}
            {p.description ? ` – ${p.description}` : ''}
          </li>
        ))}
      </ul>
    </details>
  );
}

function CommandItem({ c }: { c: HelpCommand }) {
  return (
    <li class="help-command" data-testid={`help-cmd-${c.name}`}>
      <div>
        <strong>{c.label}</strong>
        {c.shortcut && <kbd>{keyLabel(c.shortcut)}</kbd>} <code class="muted">{c.name}</code>
      </div>
      <p class="muted">{c.description}</p>
      <Params c={c} />
    </li>
  );
}

/** Příkazy po skupinách; s výběrem skupin rozbalené, celý přehled sbalený. */
export function CommandsList({ r, groups }: { r: CommandRegistry; groups: readonly string[] }) {
  const all = commandOverview(r, groups.length ? groups : undefined);
  return (
    <div class="help-commands" data-testid="help-commands">
      {all.map((g) => (
        <details key={g.group} open={groups.length > 0}>
          <summary>
            {g.group} <span class="muted">({g.commands.length})</span>
          </summary>
          <ul>
            {g.commands.map((c) => (
              <CommandItem key={c.name} c={c} />
            ))}
          </ul>
        </details>
      ))}
    </div>
  );
}

export function QueriesList({ r }: { r: CommandRegistry }) {
  const q = queryOverview(r);
  return (
    <details class="help-commands">
      <summary>
        Dotazy <span class="muted">({q.length})</span>
      </summary>
      <ul>
        {q.map((c) => (
          <CommandItem key={c.name} c={c} />
        ))}
      </ul>
    </details>
  );
}

/** Klávesy po kontextech (nebo jen vybrané kontexty). */
export function KeysList({ contexts }: { contexts: readonly string[] }) {
  const all = [...new Set(KEY_TABLE.map((e) => e.context))].filter(
    (c) => !contexts.length || contexts.includes(c),
  );
  return (
    <div data-testid="help-keys">
      {all.map((ctx: KeyContext) => (
        <section key={ctx}>
          <h4>{ctx}</h4>
          <table class="help-table help-keys">
            <tbody>
              {KEY_TABLE.filter((e) => e.context === ctx).map((e) => (
                <tr key={e.keys}>
                  <td>
                    <kbd>{keyLabel(e.keys)}</kbd>
                  </td>
                  <td>{e.action}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
    </div>
  );
}

/** Obsah nápovědy po oddílech (rozcestník). */
export function ContentsList({ links }: { links: HelpLinks }) {
  return (
    <div class="help-contents" data-testid="help-contents">
      {pageSections().map(([section, pages]) => (
        <section key={section}>
          <h4>{section}</h4>
          <ul>
            {pages
              .filter((p) => p.id !== HOME_PAGE)
              .map((p) => (
                <li key={p.id}>
                  <a
                    href={`?napoveda=${p.id}`}
                    data-testid={`help-page-${p.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      links.page(p.id);
                    }}
                  >
                    {p.title}
                  </a>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
