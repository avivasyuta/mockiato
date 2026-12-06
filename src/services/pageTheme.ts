/**
 * Shared look for the UI Mockiato injects into inspected pages (the active-status badge
 * and the "intercepted request" toast).
 *
 * The values mirror the extension's own Mantine theme (default palette, `md` radius,
 * system font stack, light/dark surfaces), so what appears on the page reads as part of
 * the extension. Everything renders inside a Shadow DOM root, so neither side's CSS can
 * leak into the other.
 */

/** CSS custom properties with Mantine's light and dark values, plus a reset for the shadow tree. */
export const themeCss = `
  :host {
    --mockiato-font: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif,
      'Apple Color Emoji', 'Segoe UI Emoji';
    --mockiato-font-mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono',
      'Courier New', monospace;
    --mockiato-radius: 8px;

    /* Light scheme: Mantine white / gray / blue-6. */
    --mockiato-surface: #ffffff;
    --mockiato-text: #000000;
    --mockiato-dimmed: #868e96;
    --mockiato-border: #dee2e6;
    --mockiato-hover: #f1f3f5;
    --mockiato-accent: #228be6;
    --mockiato-link: #1c7ed6;
    --mockiato-shadow-sm: 0 1px 3px rgba(0, 0, 0, 0.05), rgba(0, 0, 0, 0.05) 0 10px 15px -5px,
      rgba(0, 0, 0, 0.04) 0 7px 7px -5px;
    --mockiato-shadow-lg: 0 1px 3px rgba(0, 0, 0, 0.05), rgba(0, 0, 0, 0.05) 0 28px 23px -7px,
      rgba(0, 0, 0, 0.04) 0 12px 12px -7px;
  }

  @media (prefers-color-scheme: dark) {
    :host {
      /* Dark scheme: Mantine dark-6 surface, dark-0 text, blue-4 / blue-7. */
      --mockiato-surface: #2e2e2e;
      --mockiato-text: #c9c9c9;
      --mockiato-dimmed: #828282;
      --mockiato-border: #424242;
      --mockiato-hover: #3b3b3b;
      --mockiato-accent: #339af0;
      --mockiato-link: #4dabf7;
      --mockiato-shadow-sm: 0 1px 3px rgba(0, 0, 0, 0.3), rgba(0, 0, 0, 0.25) 0 10px 15px -5px;
      --mockiato-shadow-lg: 0 1px 3px rgba(0, 0, 0, 0.3), rgba(0, 0, 0, 0.35) 0 28px 23px -7px,
        rgba(0, 0, 0, 0.3) 0 12px 12px -7px;
    }
  }

  /* Inherited properties (color, font, line-height, letter-spacing...) set on the host
     by page CSS would otherwise flow into the shadow tree. */
  .mockiato-root {
    all: initial;
    box-sizing: border-box;
    font-family: var(--mockiato-font);
    font-size: 14px;
    line-height: 1.55;
    color: var(--mockiato-text);
    -webkit-font-smoothing: antialiased;
    -moz-osx-font-smoothing: grayscale;
  }

  .mockiato-root *,
  .mockiato-root *::before,
  .mockiato-root *::after {
    box-sizing: border-box;
  }
`;

/** Above practically anything a page can put on screen. */
const maxZIndex = '2147483647';

/**
 * Creates a fixed, page-CSS-resistant host element with an open shadow root holding `css`.
 *
 * Positioning is set inline with `!important`, which beats any page stylesheet. `display`
 * is left alone: callers (and the content script) toggle it through `element.style.display`.
 */
export const createShadowHost = (
  id: string,
  position: Partial<Record<'top' | 'right' | 'bottom' | 'left', string>>,
  css: string,
): { host: HTMLDivElement; root: ShadowRoot } => {
  const host = document.createElement('div');
  host.id = id;

  const hostStyles: Record<string, string> = {
    position: 'fixed',
    top: 'auto',
    right: 'auto',
    bottom: 'auto',
    left: 'auto',
    ...position,
    'z-index': maxZIndex,
    margin: '0',
    padding: '0',
    border: '0',
    width: 'auto',
    height: 'auto',
    'min-width': '0',
    'min-height': '0',
    'max-width': 'none',
    'max-height': 'none',
    background: 'transparent',
    'box-shadow': 'none',
    transform: 'none',
    filter: 'none',
    opacity: '1',
    visibility: 'visible',
    overflow: 'visible',
    float: 'none',
    'pointer-events': 'none',
  };

  Object.entries(hostStyles).forEach(([property, value]) => host.style.setProperty(property, value, 'important'));

  const root = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = themeCss + css;
  root.appendChild(style);

  return { host, root };
};
