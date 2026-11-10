/**
 * Shared KTAS (Korean Triage and Acuity Scale) display metadata.
 * `hex` is used for map markers/routes and inline styles; `soft` for tinted backgrounds.
 */
export const KTAS = {
  1: { label: 'KTAS 1 Resus', hex: '#B3261E', soft: '#FBECEA' },
  2: { label: 'KTAS 2 Emergent', hex: '#B8541A', soft: '#FBEFE6' },
  3: { label: 'KTAS 3 Urgent', hex: '#9A6A0A', soft: '#FDF0D9' },
  4: { label: 'KTAS 4 Less Urgent', hex: '#3560C8', soft: '#E9F0FD' },
  5: { label: 'KTAS 5 Non-Urgent', hex: '#2A8060', soft: '#E5F4EC' },
};

/** Colour for a call that has not been triaged yet. */
export const UNTRIAGED_HEX = '#6B7585';

/** Route colours shared by both map views. */
export const ROUTE_AMBULANCE_HEX = '#3560C8';
export const ROUTE_FALLBACK_HEX = '#B8541A';