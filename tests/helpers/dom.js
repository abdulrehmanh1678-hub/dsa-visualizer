import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

/**
 * Load index.html into jsdom and expose its globals so the real app modules
 * can be imported and driven from Node.
 */
export function setupDom({ url = 'http://localhost/' } = {}) {
  const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
  // Drop the module script: the test imports main.js itself.
  const dom = new JSDOM(html.replace(/<script type="module"[^>]*><\/script>/, ''), {
    url,
    pretendToBeVisual: true,
  });
  const { window } = dom;
  window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  for (const key of [
    'window',
    'document',
    'location',
    'history',
    'localStorage',
    'matchMedia',
    'Option',
    'HTMLElement',
    'Event',
    'KeyboardEvent',
    'MouseEvent',
  ]) {
    Object.defineProperty(globalThis, key, { value: window[key], configurable: true, writable: true });
  }
  return dom;
}
