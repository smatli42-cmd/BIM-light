// Styl kresby, která nemá vlastní pohled (výkres místnosti při založení, obrázek ve výpisu): styl prvního
// půdorysu, a je-li hrubý (Studie), tak první styl se střední podrobností (Projekt).
import type { Id } from '../ids/index.ts';
import type { Model } from '../model/types.ts';

export function drawingStyleId(m: Model): Id {
  const first = Object.values(m.views)[0]?.styleId ?? '';
  const { styles } = m.display;
  if (styles[first] && styles[first].detail !== 'coarse') return first;
  return (
    Object.values(styles).find((s) => s.detail === 'medium')?.id ?? (first || Object.keys(styles)[0] || '')
  );
}
