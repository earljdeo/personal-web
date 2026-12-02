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
  sassOptions: {
    // Bootstrap 5.3 (src/styles/bootstrap.scss) is written with @import, global functions and
    // the old if() syntax, which print over 200 Sass deprecation warnings on every build. These
    // are the categories it triggers. bootstrap.scss loads Bootstrap by relative path (see the
    // note there), so quietDeps alone would not hide them. The site's own Sass is checked for
    // deprecations in tests/int/styles.int.spec.ts instead.
    quietDeps: true,
    silenceDeprecations: ['import', 'global-builtin', 'color-functions', 'if-function'],
  },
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
