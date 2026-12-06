import { EXTENSION_NAME } from '~/constant';

import { createShadowHost } from './pageTheme';

const closeTimeout = 10000;
const stackId = 'mockiato-alert-stack';

const closeSVG =
  // eslint-disable-next-line max-len
  '<svg viewBox="0 0 15 15" aria-hidden="true" width="16" height="16"><path d="M11.78 4.03a.75.75 0 0 0-1.06-1.06L7.5 6.19 4.28 2.97a.75.75 0 0 0-1.06 1.06L6.44 7.25 3.22 10.47a.75.75 0 1 0 1.06 1.06L7.5 8.31l3.22 3.22a.75.75 0 1 0 1.06-1.06L8.56 7.25l3.22-3.22Z" fill="currentColor"/></svg>';

const css = `
  @keyframes mockiato-alert-in {
    from { opacity: 0; transform: translateX(24px); }
    to { opacity: 1; transform: translateX(0); }
  }

  .mockiato-alert-stack {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 8px;
    pointer-events: none;
  }

  .mockiato-alert {
    position: relative;
    display: flex;
    align-items: flex-start;
    gap: 8px;
    width: 400px;
    max-width: calc(100vw - 32px);
    padding: 10px 10px 10px 22px;
    background: var(--mockiato-surface);
    border: 1px solid var(--mockiato-border);
    border-radius: var(--mockiato-radius);
    box-shadow: var(--mockiato-shadow-lg);
    pointer-events: auto;
    animation: mockiato-alert-in 200ms ease-out;
  }

  .mockiato-alert::before {
    content: '';
    position: absolute;
    top: 8px;
    bottom: 8px;
    left: 6px;
    width: 4px;
    border-radius: 4px;
    background: var(--mockiato-accent);
  }

  .mockiato-alert-text {
    flex: 1;
    min-width: 0;
  }

  .mockiato-alert-title {
    display: block;
    font-weight: 500;
    color: var(--mockiato-text);
  }

  .mockiato-alert-url {
    margin-top: 2px;
    font-family: var(--mockiato-font-mono);
    font-size: 12px;
    color: var(--mockiato-link);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .mockiato-alert-spoiler {
    margin-top: 4px;
    font-size: 12px;
    color: var(--mockiato-dimmed);
  }

  .mockiato-alert-close {
    all: unset;
    flex-shrink: 0;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    border-radius: var(--mockiato-radius);
    color: var(--mockiato-dimmed);
    cursor: pointer;
    transition: background-color 150ms ease, color 150ms ease;
  }

  .mockiato-alert-close:hover {
    background: var(--mockiato-hover);
    color: var(--mockiato-text);
  }

  .mockiato-alert-close:focus-visible {
    outline: 2px solid var(--mockiato-accent);
    outline-offset: 1px;
  }

  @media (prefers-reduced-motion: reduce) {
    .mockiato-alert {
      animation: none;
    }
  }
`;

let stackRoot: HTMLElement | null = null;

export const createStack = (): void => {
  const { host, root } = createShadowHost(stackId, { top: '16px', right: '16px' }, css);

  const stack = document.createElement('div');
  stack.className = 'mockiato-root mockiato-alert-stack';
  root.appendChild(stack);
  stackRoot = stack;

  document.body.appendChild(host);
};

const createAlertNode = (url: string | URL): HTMLDivElement => {
  const href = String(url);

  const alert = document.createElement('div');
  alert.className = 'mockiato-alert';
  alert.setAttribute('role', 'status');

  const text = document.createElement('div');
  text.className = 'mockiato-alert-text';

  const title = document.createElement('span');
  title.className = 'mockiato-alert-title';
  title.textContent = 'Mockiato intercepted request';

  // textContent, not innerHTML: the URL comes from the page and must never be parsed as markup.
  const urlNode = document.createElement('div');
  urlNode.className = 'mockiato-alert-url';
  urlNode.title = href;
  urlNode.textContent = href;

  const spoiler = document.createElement('div');
  spoiler.className = 'mockiato-alert-spoiler';
  spoiler.textContent = 'See logs in the «Mockiato» tab in Dev Tools.';

  text.append(title, urlNode, spoiler);

  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'mockiato-alert-close';
  close.setAttribute('aria-label', 'Close');
  close.innerHTML = closeSVG;
  close.onclick = () => alert.remove();

  alert.append(text, close);

  return alert;
};

const logToConsole = (url: string | URL): void => {
  const text = `${EXTENSION_NAME} intercepted request to ${url}. See logs in the «Mockiato» tab in Dev Tools.`;
  // eslint-disable-next-line no-console
  console.warn(text);
};

export const showAlert = (url: string) => {
  logToConsole(url);

  if (!stackRoot?.isConnected) {
    // eslint-disable-next-line no-console
    console.warn("Mockiato stack node wasn't found.");
    return;
  }

  const alert = createAlertNode(url);
  stackRoot.appendChild(alert);

  setTimeout(() => {
    alert.remove();
  }, closeTimeout);
};
