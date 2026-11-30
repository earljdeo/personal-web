import { revalidatePath } from 'next/cache'
import type {
  CollectionAfterChangeHook,
  CollectionAfterDeleteHook,
  GlobalAfterChangeHook,
  PayloadRequest,
} from 'payload'

import { clearPublicMediaCache } from '../access/media-read'

/**
 * The public site is statically rendered. After content changes, rebuild the homepage so the
 * update appears without a redeploy. The seed passes `context.disableRevalidate` because it
 * runs outside Next.js.
 */
function revalidateHome(req: PayloadRequest) {
  clearPublicMediaCache()
  if (req.context?.disableRevalidate) return

  try {
    revalidatePath('/')
  } catch (error) {
    req.payload.logger.warn({
      err: error,
      msg: 'Could not revalidate the homepage after a content change.',
    })
  }
}

export const revalidateAfterCollectionChange: CollectionAfterChangeHook = ({ doc, req }) => {
  revalidateHome(req)
  return doc
}

export const revalidateAfterCollectionDelete: CollectionAfterDeleteHook = ({ doc, req }) => {
  revalidateHome(req)
  return doc
}

export const revalidateAfterGlobalChange: GlobalAfterChangeHook = ({ doc, req }) => {
  revalidateHome(req)
  return doc
}
