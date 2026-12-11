// This function is stringified and run inside a Web Worker: it must be
// self-contained (no imports, no closures over module variables).
function download() {
  const nonNullable = <T>(value: T): value is NonNullable<T> => value != null;

  self.onmessage = function (
    ev: MessageEvent<{
      id: number;
      url: string;
      credentials?: RequestCredentials;
      replacements?: [string, string][];
    }>,
  ) {
    const { id, url, credentials, replacements } = ev.data;
    fetch(url, {
      credentials: credentials ?? 'include',
    })
      .then((response) => {
        if (!response.ok) {
          // CloudFront / S3 errors (403 MissingKey, AccessDenied, 404
          // NoSuchKey...) must not be rendered as book pages
          return response.text().then((body) => {
            const code = /<Code>([^<]+)<\/Code>/.exec(body)?.[1];
            throw new Error(`HTTP ${response.status}${code ? ` ${code}` : ''}`);
          });
        }
        return response.text();
      })
      .then((res) => {
        let html = res;
        if (replacements?.length) {
          for (let i = 0, l = replacements.length; i < l; i++) {
            const replacement = replacements[i];
            if (replacement) {
              const [replaceThis, forThis] = replacement;
              html = html.split(replaceThis).join(forThis);
            }
          }
        }
        const images = Array.from(html.matchAll(/<img[^>]+src="([^">]+)"/g))
          .map((img) => img[1])
          .filter(nonNullable);
        self.postMessage({ id, html, images });
      })
      .catch((ex: unknown) => {
        self.postMessage({
          id,
          error: ex instanceof Error ? ex.message : String(ex),
        });
      });
  };
}

let worker: Worker | undefined = undefined;

export interface DownloadWorkerResponse {
  html: string;
  images: string[];
}

interface DownloadWorkerMessage {
  id: number;
  html?: string;
  images?: string[];
  error?: string;
}

interface PendingRequest {
  resolve: (response: DownloadWorkerResponse) => void;
  reject: (error: Error) => void;
}

let lastRequestId = 0;
const pendingRequests = new Map<number, PendingRequest>();

export const getWorker = () => {
  if (!worker) {
    worker = new Worker(
      URL.createObjectURL(
        new Blob(['(' + download.toString() + ')()'], {
          type: 'text/javascript',
        }),
      ),
    );
    worker.onmessage = (ev: MessageEvent<DownloadWorkerMessage>) => {
      const { id, html, images, error } = ev.data;
      const request = pendingRequests.get(id);
      if (!request) {
        return;
      }
      pendingRequests.delete(id);
      if (error !== undefined) {
        request.reject(new Error(error));
      } else {
        request.resolve({ html: html ?? '', images: images ?? [] });
      }
    };
    worker.onerror = (ev) => {
      // Unexpected worker failure: fail every pending request
      const error = new Error(`Download worker error: ${ev.message}`);
      pendingRequests.forEach((request) => request.reject(error));
      pendingRequests.clear();
    };
  }
  return worker;
};

/**
 * Downloads an HTML content in the download worker. Each request has its own
 * id, so concurrent downloads (current page, right page, background preload)
 * cannot get each other's response.
 */
export const requestDownload = (
  url: string,
  replacements: [string, string][],
  credentials: RequestCredentials,
) =>
  new Promise<DownloadWorkerResponse>((resolve, reject) => {
    try {
      const currentWorker = getWorker();
      lastRequestId += 1;
      const id = lastRequestId;
      pendingRequests.set(id, { resolve, reject });
      currentWorker.postMessage({ id, url, replacements, credentials });
    } catch (ex) {
      reject(ex as Error);
    }
  });

export default download;
