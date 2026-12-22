import { getState, updateState } from '@/utils/state';

/**
 * Reads the fonts used by the text of the current chapter and updates
 * `usesBookFonts`. The converter replaces any font family that is not embedded
 * in the book with `inherit`, so text that does not inherit the reader font is
 * using an embedded one.
 *
 * @returns CSS `font` shorthands used by the chapter
 */
export const getChapterFonts = (): Set<string> => {
  const fonts = new Set<string>();
  const state = getState();
  const root = state.content.firstElementChild;

  if (state.layout !== 'flow' || !root) {
    return fonts;
  }

  const readerFont = state.win.getComputedStyle(state.content).fontFamily;
  const familyByElement = new Map<Element, string>();
  let total = 0;
  let withBookFont = 0;

  const walker = state.doc.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const { parentElement, textContent } = walker.currentNode;
    const length = textContent?.trim().length ?? 0;
    if (parentElement && length) {
      let fontFamily = familyByElement.get(parentElement);
      if (fontFamily === undefined) {
        const style = state.win.getComputedStyle(parentElement);
        fontFamily = style.fontFamily;
        familyByElement.set(parentElement, fontFamily);
        fonts.add(`${style.fontStyle} ${style.fontWeight} 16px ${fontFamily}`);
      }
      total += length;
      if (fontFamily !== readerFont) {
        withBookFont += length;
      }
    }
  }

  // Chapters without text (cover, images...) keep the previous value
  if (total) {
    updateState({ usesBookFonts: withBookFont > total / 2 });
  }

  return fonts;
};

/**
 * Downloads the embedded fonts not used yet, so that opening other chapters
 * does not have to wait for them.
 */
export const preloadBookFonts = () => {
  const state = getState();
  if (state.layout !== 'flow') {
    return;
  }
  state.doc.fonts.forEach((font) => {
    const family = font.family.replace(/["']/g, '');
    // `fontsUrls` has the families provided by the host app
    if (font.status === 'unloaded' && !state.fontsUrls.has(family)) {
      font.load().catch(() => {
        console.warn(`Could not preload book font ${family}`);
      });
    }
  });
};
