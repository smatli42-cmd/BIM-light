// Vykreslení bloků stránky nápovědy (help/markdown.ts) jako Preact prvků – bez vkládání HTML.
// Odkazy: `napoveda:<id>[#kotva]` otevře stránku, `ukazka:<klíč>` ukázku, `http…` novou záložku.
import type { ComponentChildren } from 'preact';
import type { Block, Inline } from '../../help/markdown.ts';

export interface HelpLinks {
  /** Otevře stránku nápovědy (`id#kotva`). */
  page(target: string): void;
  /** Otevře ukázku `?ukazka=<klíč>`. */
  sample(key: string): void;
}

function Link({ v, href, links }: { v: string; href: string; links: HelpLinks }) {
  const [scheme, rest = ''] = href.split(/:(.*)/s);
  if (scheme === 'napoveda' || scheme === 'ukazka') {
    const go = () => (scheme === 'napoveda' ? links.page(rest) : links.sample(rest));
    return (
      <a
        href={`?${scheme}=${rest}`}
        class={scheme === 'ukazka' ? 'help-sample-link' : undefined}
        data-testid={`help-link-${rest}`}
        onClick={(e) => {
          e.preventDefault();
          go();
        }}
      >
        {v}
      </a>
    );
  }
  return (
    <a href={href} target="_blank" rel="noreferrer">
      {v}
    </a>
  );
}

export function Inlines({ v, links }: { v: readonly Inline[]; links: HelpLinks }) {
  return (
    <>
      {v.map((x, i) => {
        if (x.t === 'b') return <strong key={i}>{x.v}</strong>;
        if (x.t === 'i') return <em key={i}>{x.v}</em>;
        if (x.t === 'code') return <code key={i}>{x.v}</code>;
        if (x.t === 'link') return <Link key={i} v={x.v} href={x.href} links={links} />;
        return x.v;
      })}
    </>
  );
}

function Heading({ level, id, children }: { level: number; id: string; children: ComponentChildren }) {
  if (level <= 1) return <h2 id={`help-${id}`}>{children}</h2>;
  if (level === 2) return <h3 id={`help-${id}`}>{children}</h3>;
  return <h4 id={`help-${id}`}>{children}</h4>;
}

/** Jeden blok; generované části (`gen`) vykreslí `renderGen`. */
export function BlockView(props: {
  b: Block;
  links: HelpLinks;
  renderGen: (what: string, args: readonly string[]) => ComponentChildren;
}) {
  const { b, links } = props;
  const I = (v: readonly Inline[]) => <Inlines v={v} links={links} />;
  switch (b.t) {
    case 'h':
      return (
        <Heading level={b.level} id={b.id}>
          {I(b.v)}
        </Heading>
      );
    case 'p':
      return <p>{I(b.v)}</p>;
    case 'quote':
      return <blockquote>{I(b.v)}</blockquote>;
    case 'ul':
    case 'ol': {
      const items = b.items.map((it, i) => <li key={i}>{I(it)}</li>);
      return b.t === 'ul' ? <ul>{items}</ul> : <ol>{items}</ol>;
    }
    case 'table':
      return (
        <table class="help-table">
          <thead>
            <tr>
              {b.head.map((c, i) => (
                <th key={i}>{I(c)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {b.rows.map((r, i) => (
              <tr key={i}>
                {r.map((c, j) => (
                  <td key={j}>{I(c)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      );
    case 'gen':
      return <>{props.renderGen(b.what, b.args)}</>;
  }
}
