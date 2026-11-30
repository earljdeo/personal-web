import { withPayload } from '@payloadcms/next/withPayload'
import type { NextConfig } from 'next'
import path from 'path'
import { fileURLToPath } from 'url'

import { getBlobToken } from './src/lib/env'
import { buildSecurityHeaders } from './src/lib/security-headers'

const __filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(__filename)

const nextConfig: NextConfig = {
  // Stop `next dev` from writing an AGENTS.md file into the repository.
  agentRules: false,
  poweredByHeader: false,
  images: {
    // Image optimization needs `sharp`, which Windows Smart App Control blocks on the development
    // PC. Images are served as uploaded (the provided files are already sized and compressed).
    // Revisit on the hosting platform: enable optimization there if sharp is available.
    unoptimized: true,
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: buildSecurityHeaders(process.env.NODE_ENV !== 'production', {
          // Headers are fixed at build time; Vercel provides the Blob token during the build.
          allowBlobUploads: Boolean(getBlobToken()),
        }),
      },
    ]
  },
  webpack: (webpackConfig) => {
    webpackConfig.resolve.extensionAlias = {
      '.cjs': ['.cts', '.cjs'],
      '.js': ['.ts', '.tsx', '.js', '.jsx'],
      '.mjs': ['.mts', '.mjs'],
    }

    return webpackConfig
  },
  turbopack: {
    root: path.resolve(dirname),
  },
}

export default withPayload(nextConfig, { devBundleServerPackages: false })
