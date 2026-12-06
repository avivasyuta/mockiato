import { statusNodeId } from '~/constant';

// `?inline` makes Vite embed the icon as a base64 data URI in the content script bundle,
// so the page never requests a file from the extension.
import iconUrl from '../../public/icons/icon128.png?inline';

import { createShadowHost } from './pageTheme';

const size = 44;

// The extension icon in a circle, pulsing with a ring in the icon's blue.
const css = `
  @keyframes mockiato-status-pulse {
    0% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(34, 139, 230, 0.6); }
    70% { transform: scale(1); box-shadow: 0 0 0 10px rgba(34, 139, 230, 0); }
    100% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(34, 139, 230, 0); }
  }

  .mockiato-status {
    position: relative;
    display: block;
    width: ${size}px;
    height: ${size}px;
  }

  .mockiato-status-icon {
    display: block;
    width: ${size}px;
    height: ${size}px;
    border-radius: 50%;
    /* The icon sits at 76% so the bucket clears the circle's edge; the gradient behind it
       continues the icon's own top-to-bottom blue, so the icon's square edge blends in. */
    background:
      url("${iconUrl}") center / 76% no-repeat,
      linear-gradient(170deg, #1d78e2 14%, #0c4fb5 86%);
    animation: mockiato-status-pulse 2s infinite;
    cursor: default;
  }

  /* A Mantine-style tooltip (gray-9 on light, gray-2 on dark). A native title attribute is not
     reliable here: Chrome does not show it over the constantly animating icon. */
  .mockiato-status-tooltip {
    position: absolute;
    top: 50%;
    right: calc(100% + 10px);
    width: max-content;
    max-width: min(360px, calc(100vw - ${size + 48}px));
    padding: 5px 10px;
    font-size: 14px;
    line-height: 1.4;
    color: #ffffff;
    background: #212529;
    border-radius: 4px;
    opacity: 0;
    visibility: hidden;
    transform: translateY(-50%);
    transition: opacity 120ms ease, visibility 120ms;
    pointer-events: none;
  }

  .mockiato-status:hover .mockiato-status-tooltip {
    opacity: 1;
    visibility: visible;
  }

  @media (prefers-color-scheme: dark) {
    .mockiato-status-tooltip {
      color: #000000;
      background: #e9ecef;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .mockiato-status-icon {
      animation: none;
      box-shadow: var(--mockiato-shadow-sm);
    }
  }
`;

export const createStatus = (isEnabled: boolean): void => {
  const { host, root } = createShadowHost(statusNodeId, { right: '16px', bottom: '16px' }, css);

  host.className = 'mockiato-status';
  host.style.display = isEnabled ? 'inline-flex' : 'none';

  const description = `Mockiato extension is enabled on ${window.location.host || 'this page'}`;

  const badge = document.createElement('div');
  badge.className = 'mockiato-root mockiato-status';
  badge.setAttribute('role', 'status');
  badge.setAttribute('aria-label', description);

  const icon = document.createElement('div');
  icon.className = 'mockiato-status-icon';

  const tooltip = document.createElement('div');
  tooltip.className = 'mockiato-status-tooltip';
  tooltip.setAttribute('aria-hidden', 'true');
  tooltip.textContent = description;

  badge.append(icon, tooltip);
  root.appendChild(badge);

  document.body.appendChild(host);
};
