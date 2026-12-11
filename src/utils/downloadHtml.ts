import { getConfig } from '@/utils/config';
import getDomainForImages from '@/utils/getDomainForImages';
import loadContentFromIframe from '@/utils/loadContentFromIframe';
import preloadImages from '@/utils/preloadImages';
import { getCdnCredentials, signUrl } from '@/utils/signedUrl';
import { requestDownload } from '@/utils/workers/download';

/**
 * Downloads a content HTML. The returned HTML is NOT signed: signatures are
 * applied when the HTML is rendered (see renderContent).
 */
const downloadHtml = async (url: string, baseUrl?: string) => {
  const replacements = new Array<[string, string]>();
  const config = getConfig();
  if (baseUrl) {
    if (baseUrl.startsWith('file://')) {
      const domain = config.localBaseUrl ?? baseUrl.split('/contents')?.[0];
      if (domain) {
        replacements.push(['%%CDN%%', domain]);
      }
    } else {
      const domain = getDomainForImages();
      replacements.push(['%%CDN%%', domain]);
    }
  }

  if (url.startsWith('file://')) {
    const { html, images } = await loadContentFromIframe(
      url,
      replacements,
      true,
    );
    preloadImages(images);
    return html;
  }

  const { html, images } = await requestDownload(
    signUrl(url),
    replacements,
    getCdnCredentials(),
  );
  preloadImages(images);
  return html;
};

export default downloadHtml;
