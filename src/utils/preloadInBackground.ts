import genericCatch from '@/tools/genericCatch';
import { getConfig } from '@/utils/config';
import getDomainForImages from '@/utils/getDomainForImages';
import loadContentFromIframe from '@/utils/loadContentFromIframe';
import preloadImages from '@/utils/preloadImages';
import requestIdleCallback from '@/utils/requestIdleCallback';
import { getCdnCredentials, signUrl } from '@/utils/signedUrl';
import { getState } from '@/utils/state';
import { requestDownload } from '@/utils/workers/download';

const preloadInBackground = () => {
  requestIdleCallback(() => {
    const state = getState();
    const config = getConfig();

    if (!state.pendingContents.size || !config.baseUrl) {
      return;
    }

    if (!state.orderedContents) {
      throw new Error('Missing contents by order map');
    }

    const currentContent = state.contentOrder;
    let direction = 1;
    let forward = 1;
    let backward = 0;

    let orderToLoad = currentContent + forward;

    while (
      !state.pendingContents.has(orderToLoad) &&
      state.loadingContents.has(orderToLoad) &&
      orderToLoad >= 0 &&
      orderToLoad < state.orderedContents.length
    ) {
      if (direction % 2) {
        forward++;
        orderToLoad = currentContent + forward;
        if (currentContent - backward > 0) {
          direction++;
        }
      } else {
        backward++;
        orderToLoad = currentContent - backward;
        if (currentContent + forward < state.orderedContents.length) {
          direction++;
        }
      }
    }

    if (
      !state.pendingContents.has(orderToLoad) ||
      state.loadingContents.has(orderToLoad)
    ) {
      return;
    }

    const content = state.orderedContents.at(orderToLoad);
    if (!content) {
      return;
    }

    if (content.html) {
      state.pendingContents.delete(content.order);
      return preloadInBackground();
    }

    state.loadingContents.add(content.order);

    const replacements = new Array<[string, string]>();
    const url = `${config.baseUrl}/${content.file}`;

    if (config.baseUrl.startsWith('file://')) {
      const domain =
        config.localBaseUrl ?? config.baseUrl.split('/contents')?.[0];
      if (domain) {
        replacements.push(['%%CDN%%', domain]);
      }
    } else {
      const domain = getDomainForImages();
      replacements.push(['%%CDN%%', domain]);
    }

    if (url.startsWith('file://')) {
      const [domain] = config.baseUrl.split('/contents');
      if (domain) {
        replacements.push(['%%CDN%%', domain]);
      }
      loadContentFromIframe(url, replacements)
        .then(({ html, images }) => {
          state.loadingContents.delete(content.order);
          if (html) {
            content.html = html;
            state.pendingContents.delete(content.order);
            preloadInBackground();
            preloadImages(images);
          }
        })
        .catch(
          genericCatch('Exception loading preloading content from iframe'),
        );
      return;
    }

    const domain = getDomainForImages();

    requestDownload(signUrl(url), [['%%CDN%%', domain]], getCdnCredentials())
      .then(({ html, images }) => {
        state.loadingContents.delete(content.order);
        content.html = html;
        state.pendingContents.delete(content.order);
        preloadInBackground();
        preloadImages(images);
      })
      .catch((ex: Error) => {
        // Keep it pending so it can be downloaded again later (e.g. after the
        // signature is renewed); do not keep preloading with a failing request
        state.loadingContents.delete(content.order);
        console.error(
          `Error preloading content ${content.slug}: ${ex.message}`,
        );
      });
  });
};

export default preloadInBackground;
