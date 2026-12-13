/**
 * Safe DOM manipulation helpers & formatting utilities.
 * Never injects raw untrusted HTML strings.
 */

export function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, val] of Object.entries(attrs)) {
    if (val === null || val === undefined || val === false) continue;
    if (key === 'className') {
      node.className = val;
    } else if (key === 'textContent') {
      node.textContent = String(val);
    } else if (key === 'dataset' && typeof val === 'object') {
      for (const [dk, dv] of Object.entries(val)) {
        if (dv !== undefined && dv !== null) node.dataset[dk] = String(dv);
      }
    } else if (key.startsWith('on') && typeof val === 'function') {
      node.addEventListener(key.slice(2).toLowerCase(), val);
    } else if (val === true) {
      node.setAttribute(key, '');
    } else {
      node.setAttribute(key, String(val));
    }
  }

  const list = Array.isArray(children) ? children : [children];
  for (const child of list) {
    if (child === null || child === undefined || child === false) continue;
    if (child instanceof Node) {
      node.appendChild(child);
    } else {
      node.appendChild(document.createTextNode(String(child)));
    }
  }
  return node;
}

export function clearNode(node) {
  while (node.firstChild) {
    node.removeChild(node.firstChild);
  }
}

export function formatVND(amount) {
  const num = Math.round(Number(amount) || 0);
  return `${num.toLocaleString('vi-VN')} ₫`;
}

/**
 * Validates that a back URL points strictly to the same origin (relative path).
 */
export function sanitizeSameOriginBackUrl(rawUrl, fallback = 'flights.html') {
  if (!rawUrl || typeof rawUrl !== 'string') return fallback;
  try {
    const parsed = new URL(rawUrl, window.location.origin);
    if (parsed.origin !== window.location.origin) return fallback;
    const allowedPages = ['/index.html', '/flights.html', '/tours.html'];
    if (!allowedPages.some((p) => parsed.pathname.endsWith(p))) {
      return fallback;
    }
    return `${parsed.pathname.split('/').pop()}${parsed.search}`;
  } catch {
    return fallback;
  }
}

export function renderStateBox({ type = 'empty', title, message, actionLabel, onAction, href }) {
  const box = el('div', { className: 'state-box', role: type === 'error' ? 'alert' : 'status' });
  if (type === 'loading') {
    box.appendChild(el('div', { className: 'spinner', 'aria-hidden': 'true' }));
  }
  box.appendChild(el('h2', { textContent: title }));
  if (message) {
    box.appendChild(el('p', { textContent: message }));
  }
  if (actionLabel) {
    if (href) {
      box.appendChild(el('a', { className: 'btn btn-primary', href, textContent: actionLabel }));
    } else if (onAction) {
      box.appendChild(
        el('button', {
          type: 'button',
          className: 'btn btn-primary',
          textContent: actionLabel,
          onClick: onAction,
        })
      );
    }
  }
  return box;
}
