/** Where the browser POSTs a file: a presigned S3 POST (url + form fields). */
export interface DirectUploadTarget {
  url: string;
  fields: Record<string, string>;
}

export interface UploadOptions {
  /** Called with 0–100 as bytes are sent. */
  onProgress?: (percent: number) => void;
  /** Abort the upload, e.g. when the photo is removed. */
  signal?: AbortSignal;
}

/** Uploads one file straight from the browser to storage. XHR, not fetch: fetch can't report upload progress. */
export function uploadToStorage(
  target: DirectUploadTarget,
  file: File,
  { onProgress, signal }: UploadOptions = {},
): Promise<void> {
  return new Promise((resolve, reject) => {
    const form = new FormData();
    for (const [name, value] of Object.entries(target.fields)) form.append(name, value);
    form.append('file', file); // must be last: S3 ignores any field after the file

    const xhr = new XMLHttpRequest();
    xhr.open('POST', target.url);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress?.(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300
        ? resolve()
        : reject(new Error(`upload_failed_${xhr.status}`));
    xhr.onerror = () => reject(new Error('upload_network_error'));
    xhr.onabort = () => reject(new DOMException('Upload cancelled', 'AbortError'));
    signal?.addEventListener('abort', () => xhr.abort(), { once: true });
    xhr.send(form);
  });
}
