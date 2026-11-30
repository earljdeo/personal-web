/**
 * The request context for one Payload call made by the seed.
 *
 * Always create a NEW object for every call. Payload keeps per-request state in `req.context`.
 * For example, the cloud-storage plugin stores the file being uploaded in
 * `req.context._payloadCloudStorage` and reuses it if it is already there. When the seed shared
 * one context object across calls, every upload after the first reused the first file, so those
 * files never reached Vercel Blob. Their database records pointed at files that did not exist.
 */
export function seedContext(): { disableRevalidate: true } {
  return { disableRevalidate: true }
}
