import { getConfig } from '@/utils/config';

/**
 * CloudFront signed-URL support.
 *
 * Some hosts (e.g. the mobile app, whose viewer runs from a `file://` page)
 * cannot rely on CloudFront signed cookies: since iOS 27, WebKit no longer
 * sends them on cross-site requests. When `signedQuery` is configured
 * (`Key-Pair-Id=...&Policy=...&Signature=...`), every request to the CDN
 * carries the signature in the query string instead.
 *
 * Content HTML is cached unsigned and signed only when it is rendered, so a
 * renewed signature (see the `setSignedQuery` action) applies to cached pages.
 */

const signatureParamsRegExp = /(^|[?&])(Key-Pair-Id|Policy|Signature|Expires)=/;

const isRemoteUrl = (url: string) => /^https?:\/\//i.test(url);

const escapeRegExp = (text: string) =>
  text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const getConfigSafe = () => {
  try {
    return getConfig();
  } catch {
    return undefined;
  }
};

export const getSignedQuery = (): string | undefined => {
  const signedQuery = getConfigSafe()?.signedQuery;
  // An empty string means "no signature"
  return signedQuery ? signedQuery : undefined;
};

export const hasSignedQuery = () => !!getSignedQuery();

/**
 * Origin of the CDN (protocol + host of `baseUrl`) when content is remote.
 */
export const getCdnOrigin = (): string | undefined => {
  const baseUrl = getConfigSafe()?.baseUrl;
  if (!baseUrl || !isRemoteUrl(baseUrl)) {
    return undefined;
  }
  const { protocol, host } = new URL(baseUrl);
  return `${protocol}//${host}`;
};

/**
 * Removes any CloudFront signature params from a URL.
 */
const stripSignature = (url: string) => {
  const queryIndex = url.indexOf('?');
  if (queryIndex === -1) {
    return url;
  }
  const path = url.slice(0, queryIndex);
  const params = url
    .slice(queryIndex + 1)
    .split('&')
    .filter((param) => param && !signatureParamsRegExp.test(`?${param}`));
  return params.length ? `${path}?${params.join('&')}` : path;
};

/**
 * Appends the configured signature to a remote URL. Local (`file://`, `blob:`,
 * `data:`) URLs and URLs without a configured signature are returned as is.
 * A previous signature in the URL is replaced.
 */
export const signUrl = (url: string, query = getSignedQuery()): string => {
  if (!query || !isRemoteUrl(url)) {
    return url;
  }
  const hashIndex = url.indexOf('#');
  const hash = hashIndex === -1 ? '' : url.slice(hashIndex);
  const withoutHash = stripSignature(
    hashIndex === -1 ? url : url.slice(0, hashIndex),
  );
  const separator = withoutHash.includes('?') ? '&' : '?';
  return `${withoutHash}${separator}${query}${hash}`;
};

/**
 * Signs every absolute CDN URL found in a chunk of HTML or CSS
 * (`src`, `href`, `srcset`, inline `url(...)`).
 */
export const signCdnUrlsInText = (text: string): string => {
  const query = getSignedQuery();
  const origin = getCdnOrigin();
  if (!query || !origin || !text) {
    return text;
  }
  const cdnUrlRegExp = new RegExp(`${escapeRegExp(origin)}[^"'\\s()<>]*`, 'g');
  return text.replace(cdnUrlRegExp, (url: string, offset: number) => {
    // Leave anchors untouched: their URLs are handled by the host app
    // (onLinkClick), not loaded by the WebView
    const tagStart = text.lastIndexOf('<', offset);
    if (tagStart !== -1 && /^<a\s/i.test(text.slice(tagStart, tagStart + 3))) {
      return url;
    }
    // srcset entries are separated by commas
    const trailingComma = url.endsWith(',') ? ',' : '';
    const cleanUrl = trailingComma ? url.slice(0, -1) : url;
    return `${signUrl(cleanUrl, query)}${trailingComma}`;
  });
};

/**
 * Resolves relative `url(...)` references of a stylesheet against its own URL
 * and signs those pointing to the CDN, so that fonts and background images
 * do not depend on cookies either.
 */
export const signCssUrls = (css: string, cssUrl: string): string => {
  const query = getSignedQuery();
  const origin = getCdnOrigin();
  if (!query || !origin) {
    return css;
  }
  const unsignedCssUrl = stripSignature(cssUrl);
  return css.replace(
    /url\(\s*(['"]?)([^'")]+)\1\s*\)/g,
    (match, quote: string, ref: string) => {
      if (/^(data:|blob:|#)/i.test(ref)) {
        return match;
      }
      let absolute: string;
      try {
        absolute = new URL(ref, unsignedCssUrl).toString();
      } catch {
        return match;
      }
      if (!absolute.startsWith(origin)) {
        return match;
      }
      return `url(${quote}${signUrl(absolute, query)}${quote})`;
    },
  );
};

/**
 * Credentials mode for CDN requests: when the URL is signed, cookies are not
 * needed (and are not sent).
 */
export const getCdnCredentials = (): RequestCredentials =>
  hasSignedQuery() ? 'omit' : 'include';
