import type { ActionHandler, SetSignedQuery } from '@/@types/actions';
import { updateConfig } from '@/utils/config';
import loadContent, { getFailedContent } from '@/utils/loadContent';
import loadContentStyles, {
  contentStylesFailed,
} from '@/utils/loadContentStyles';
import preloadInBackground from '@/utils/preloadInBackground';

/**
 * Renews the CloudFront signature used for CDN requests and retries what
 * failed to download with the previous one (book stylesheet, last content).
 */
const setSignedQuery: ActionHandler<SetSignedQuery> = ({ action, state }) => {
  updateConfig({ signedQuery: action.signedQuery });
  // The book stylesheet is requested once on setup: if it failed, retry it
  // too, or the page would render without its layout
  if (contentStylesFailed()) {
    loadContentStyles(state.doc);
  }
  const failedContent = getFailedContent();
  if (failedContent) {
    loadContent(failedContent);
  } else {
    preloadInBackground();
  }
};

export default setSignedQuery;
