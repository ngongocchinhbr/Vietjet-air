/**
 * Neutral vector/typographic airline badges (no unauthorized trademark scraping).
 */

import { el } from './dom.js';

const AIRLINE_FALLBACKS = {
  VJ: { name: 'VietJet Air', color: '#ee1d23' },
  VN: { name: 'Vietnam Airlines', color: '#00558f' },
  SQ: { name: 'Singapore Airlines', color: '#1d3c6a' },
  QH: { name: 'Bamboo Airways', color: '#15803d' },
  TG: { name: 'Thai Airways', color: '#6b21a8' },
  AK: { name: 'AirAsia', color: '#dc2626' },
};

export function createAirlineBadge(code, name, color) {
  const info = AIRLINE_FALLBACKS[code] || { name: name || code, color: '#334155' };
  const pill = el('span', {
    className: 'airline-code-pill',
    textContent: code,
    style: `background-color: ${color || info.color};`,
    'aria-hidden': 'true',
  });
  return el('span', { className: 'airline-badge' }, [
    pill,
    el('span', { textContent: name || info.name }),
  ]);
}
