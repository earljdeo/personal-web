import type { CollectionConfig } from 'payload'

import { isAdmin } from '../access'

export const Users: CollectionConfig = {
  slug: 'users',
  labels: { singular: 'Admin user', plural: 'Admin users' },
  admin: {
    group: 'Settings',
    useAsTitle: 'email',
    description: 'People who can sign in to this admin panel. Every user here is a full admin.',
  },
  access: {
    read: isAdmin,
    create: isAdmin,
    update: isAdmin,
    delete: isAdmin,
  },
  auth: {
    // Lock an account for 15 minutes after 5 failed sign-in attempts (brute-force protection).
    maxLoginAttempts: 5,
    lockTime: 15 * 60 * 1000,
    cookies: {
      sameSite: 'Lax',
      secure: process.env.NODE_ENV === 'production',
    },
  },
  fields: [
    // Email and password are added automatically by Payload.
  ],
}
