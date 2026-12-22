import {
  getCdnCredentials,
  hasSignedQuery,
  signCssUrls,
  signUrl,
} from '@/utils/signedUrl';
import { updateState } from '@/utils/state';

let cssUrl: string | undefined;
let styleElement: HTMLLinkElement | HTMLStyleElement | undefined;
let failed = false;

/**
 * True if the book stylesheet could not be loaded (e.g. CloudFront 403 because
 * the signature was missing or expired), so it can be retried.
 */
export const contentStylesFailed = () => failed;

/**
 * Flags the book styles as failed because of its fonts, see `waitForFonts`.
 */
export const setContentStylesFailed = () => {
  failed = true;
};

export const hasContentStyles = () => !!cssUrl;

const onFinish = () => {
  updateState((current) => {
    if (
      current.coreCssLoaded &&
      (current.layout === 'fixed' || current.fontsCssLoaded)
    ) {
      return { contentCssLoaded: true, loadingStyles: false };
    }
    return { contentCssLoaded: true };
  });
};

const replaceStyleElement = (
  doc: Document,
  element: HTMLLinkElement | HTMLStyleElement,
) => {
  styleElement?.remove();
  styleElement = element;
  doc.head.appendChild(element);
};

const appendLink = (doc: Document, url: string) => {
  const link = doc.createElement('link');
  link.rel = 'stylesheet';
  link.type = 'text/css';
  link.referrerPolicy = 'no-referrer';
  link.href = signUrl(url);
  link.onload = () => {
    failed = false;
    onFinish();
  };
  link.onerror = (ex) => {
    failed = true;
    console.error('Error loading content styles', ex);
    onFinish();
  };
  replaceStyleElement(doc, link);
};

/**
 * Loads (or reloads) the book stylesheet. Called on setup and again when the
 * CDN signature is renewed after a failure (see the `setSignedQuery` action).
 */
const loadContentStyles = (doc: Document, url: string | undefined = cssUrl) => {
  if (!url) {
    return;
  }
  cssUrl = url;

  if (styleElement) {
    // Reloading after a failure: the current page was laid out without the
    // book styles. Flag styles as loading so that layout waits for them, and
    // the cssLoaded listener lays the page out again (scale, zoom, scroll)
    // once they are applied
    updateState({ contentCssLoaded: false, loadingStyles: true });
  }

  if (!hasSignedQuery() || !/^https?:\/\//i.test(url)) {
    appendLink(doc, url);
    return;
  }

  // Relative url(...) references inside a <link> stylesheet would be
  // requested without the signature, so the stylesheet is downloaded and its
  // CDN references are signed before injecting it
  fetch(signUrl(url), {
    credentials: getCdnCredentials(),
    referrerPolicy: 'no-referrer',
  })
    .then((response) => {
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      return response.text();
    })
    .then((css) => {
      const style = doc.createElement('style');
      style.textContent = signCssUrls(css, url);
      replaceStyleElement(doc, style);
      failed = false;
      onFinish();
    })
    .catch((ex: Error) => {
      console.error(`Error downloading content styles: ${ex.message}`);
      appendLink(doc, url);
    });
};

export default loadContentStyles;
