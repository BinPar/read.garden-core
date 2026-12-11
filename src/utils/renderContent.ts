import setCssVariable from '@/tools/setCssVariable';
import { signCdnUrlsInText } from '@/utils/signedUrl';
import { getState, updateState } from '@/utils/state';

const renderContent = (
  unsignedLeftHtml: string,
  unsignedRightHtml?: string,
) => {
  const state = getState();
  // Contents are cached unsigned: sign CDN URLs (images, links...) right
  // before rendering, so a renewed signature also applies to cached pages
  const leftHtml = signCdnUrlsInText(unsignedLeftHtml);
  const rightHtml =
    unsignedRightHtml === undefined
      ? undefined
      : signCdnUrlsInText(unsignedRightHtml);
  updateState({ rendering: true });
  setCssVariable('viewer-margin-top', '200svh');

  // If double-page layout is active, render into left/right containers
  if (state.layout === 'fixed' && state.content && state.contentRight) {
    state.content.innerHTML = leftHtml;
    state.contentRight.innerHTML = rightHtml ?? '';
    return;
  }

  // Fallback to single content container
  state.content.innerHTML = leftHtml;
};

export default renderContent;
