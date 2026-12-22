import genericCatch from '@/tools/genericCatch';
import dispatchEvent from '@/utils/events/dispatchEvent';
import { getChapterFonts, preloadBookFonts } from '@/utils/flow/bookFonts';
import loadContentStyles, {
  setContentStylesFailed,
} from '@/utils/loadContentStyles';
import requestIdleCallback from '@/utils/requestIdleCallback';
import { getState } from '@/utils/state';

const MAX_RETRIES = 2;
const RETRY_DELAY = 1000;
let retries = 0;

/**
 * Runs the callback (which measures and shows the chapter) once the fonts used
 * by the chapter are loaded. There is no timeout on purpose: obfuscated text is
 * unreadable with any other font, and pages would be measured wrong.
 */
const waitForFonts = (callback: () => void) => {
  const { content, doc } = getState();
  const root = content.firstElementChild;
  const fonts = Array.from(getChapterFonts());

  const show = () => {
    callback();
    requestIdleCallback(preloadBookFonts);
  };

  // Another chapter or the styles are being loaded: they are laid out later
  const isOutdated = () =>
    content.firstElementChild !== root || getState().loadingStyles;

  const onError = () => {
    if (retries < MAX_RETRIES) {
      retries++;
      setTimeout(() => {
        if (!isOutdated()) {
          // A failed font is only requested again with a new stylesheet. The
          // chapter is laid out when it is loaded
          loadContentStyles(doc);
        }
      }, RETRY_DELAY);
      return;
    }
    // Let the host app renew the CDN signature (`setSignedQuery` reloads the
    // failed styles). Retries are not reset until a font loads, so a font that
    // does not exist does not delay every chapter
    setContentStylesFailed();
    dispatchEvent({
      type: 'contentDownloadError',
      contentSlug: getState().contentSlug,
      error: 'Error loading book fonts',
    });
    callback();
  };

  Promise.all(
    fonts.map((font) =>
      doc.fonts.load(font).then(
        // WebKit does not reject when a font fails, it has to be checked
        (faces) => faces.every((face) => face.status !== 'error'),
        () => false,
      ),
    ),
  )
    .then((results) => {
      if (isOutdated()) {
        return;
      }
      if (results.every(Boolean)) {
        retries = 0;
        show();
      } else {
        onError();
      }
    })
    .catch(genericCatch('Exception waiting for fonts'));
};

export default waitForFonts;
