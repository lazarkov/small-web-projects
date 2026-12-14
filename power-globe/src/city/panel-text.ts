import { t } from '../i18n';

/**
 * Info-sheet text every city can share (each a function: strings are looked
 * up in the page's language when the panel is built).
 */

/** How to move around the city. */
export const howToMove = (): string =>
  t(`<p class="hint">Move around like a map: drag to pan, right-drag (or two fingers) to rotate and tilt, scroll or pinch to zoom; W A S D pan too. The buttons on the right switch between day and night, return to the whole city, and the compass turns the view back to north.</p>`);

/** How the city is drawn. */
export const howItIsDrawn = (): string =>
  t(`<p class="hint">Ordinary city blocks are drawn procedurally from the extent of the city at the time; tall buildings use their real footprints and heights, landmarks are modelled one by one. It is a reconstruction, not a survey.</p>`);

/** The OpenStreetMap credit. */
export const osmSource = (): { label: string; cite: string } => ({
  label: t('Geography, rivers, railways and buildings'),
  cite: t('© OpenStreetMap contributors, Open Database License (ODbL); heights from OSM tags, estimated from storeys where missing'),
});

/** The event images' credit. */
export const imagesSource = (): { label: string; cite: string } => ({
  label: t('Event images'),
  cite: t('The lead image of each event’s Wikipedia article, used only where it is freely licensed on Wikimedia Commons; each image is credited on its card'),
});
