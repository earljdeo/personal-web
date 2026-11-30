import type { GlobalConfig } from 'payload'

import { isAdmin, publicGlobalRead } from '../access'
import { revalidateAfterGlobalChange } from '../hooks/revalidate-site'

export const SECTION_TARGET_OPTIONS = [
  { label: 'Home', value: 'home' },
  { label: 'About Me', value: 'about' },
  { label: 'Resume', value: 'resume' },
  { label: 'Experiences', value: 'experiences' },
  { label: 'Contact', value: 'contact' },
]

/**
 * Shared settings for every content global: public read (published only), admin-only edits,
 * drafts so changes can be saved before publishing, and a homepage rebuild after publishing.
 */
export function contentGlobal(
  config: Omit<GlobalConfig, 'access' | 'versions'> & { group?: string },
): GlobalConfig {
  const { group = 'Website content', admin, hooks, ...rest } = config

  return {
    ...rest,
    admin: { group, ...admin },
    access: { read: publicGlobalRead, update: isAdmin },
    versions: { drafts: true, max: 20 },
    hooks: { ...hooks, afterChange: [...(hooks?.afterChange ?? []), revalidateAfterGlobalChange] },
  }
}
