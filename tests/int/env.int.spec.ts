import { describe, expect, it } from 'vitest'

import { getBlobToken, getResendApiKey, requireEnv, resolveDatabaseUrl } from '@/lib/env'

describe('requireEnv', () => {
  it('returns the value when the variable is set', () => {
    expect(requireEnv('DATABASE_URL', { DATABASE_URL: 'postgres://example' })).toBe(
      'postgres://example',
    )
  })

  it.each([undefined, '', '   '])('throws a message naming the variable when it is %j', (value) => {
    expect(() => requireEnv('PAYLOAD_SECRET', { PAYLOAD_SECRET: value })).toThrow(
      'Missing required environment variable PAYLOAD_SECRET',
    )
  })
})

describe('resolveDatabaseUrl', () => {
  const pooled = 'postgres://user:pw@ep-x-pooler.neon.tech/db?sslmode=verify-full'
  const direct = 'postgres://user:pw@ep-x.neon.tech/db?sslmode=verify-full'

  it('uses the pooled URL in production, even when a direct URL is set', () => {
    expect(
      resolveDatabaseUrl({
        NODE_ENV: 'production',
        DATABASE_URL: pooled,
        DATABASE_URL_UNPOOLED: direct,
      }),
    ).toBe(pooled)
  })

  it.each(['development', 'test', undefined])(
    'uses the direct URL when NODE_ENV is %j and it is set',
    (nodeEnv) => {
      expect(
        resolveDatabaseUrl({
          NODE_ENV: nodeEnv,
          DATABASE_URL: pooled,
          DATABASE_URL_UNPOOLED: direct,
        }),
      ).toBe(direct)
    },
  )

  it.each(['production', 'development', undefined])(
    'uses the direct URL for migrations (DATABASE_CONNECTION=direct) when NODE_ENV is %j',
    (nodeEnv) => {
      expect(
        resolveDatabaseUrl({
          NODE_ENV: nodeEnv,
          DATABASE_CONNECTION: 'direct',
          DATABASE_URL: pooled,
          DATABASE_URL_UNPOOLED: direct,
        }),
      ).toBe(direct)
    },
  )

  it('lets migrations outside Vercel (CI, local) fall back to DATABASE_URL without a direct URL', () => {
    expect(
      resolveDatabaseUrl({
        NODE_ENV: 'production',
        DATABASE_CONNECTION: 'direct',
        DATABASE_URL: pooled,
      }),
    ).toBe(pooled)
  })

  describe('migrations on Vercel', () => {
    const migrationOnVercel = {
      VERCEL: '1',
      NODE_ENV: 'production',
      DATABASE_CONNECTION: 'direct',
      DATABASE_URL: pooled,
    }

    it.each([undefined, '', '   '])(
      'stop with a clear error when DATABASE_URL_UNPOOLED is %j',
      (value) => {
        expect(() =>
          resolveDatabaseUrl({ ...migrationOnVercel, DATABASE_URL_UNPOOLED: value }),
        ).toThrow('Missing environment variable DATABASE_URL_UNPOOLED')
      },
    )

    it('never put a connection string in the error message', () => {
      let message = ''
      try {
        resolveDatabaseUrl(migrationOnVercel)
      } catch (error) {
        message = error instanceof Error ? error.message : String(error)
      }
      expect(message).toContain('DATABASE_URL_UNPOOLED')
      expect(message).not.toContain(pooled)
      expect(message).not.toContain('postgres://')
    })

    it('use the direct URL when it is set', () => {
      expect(resolveDatabaseUrl({ ...migrationOnVercel, DATABASE_URL_UNPOOLED: direct })).toBe(
        direct,
      )
    })

    it('do not affect the Vercel build or server, which use the pooled URL', () => {
      expect(
        resolveDatabaseUrl({ VERCEL: '1', NODE_ENV: 'production', DATABASE_URL: pooled }),
      ).toBe(pooled)
    })
  })

  it('ignores other DATABASE_CONNECTION values in production', () => {
    expect(
      resolveDatabaseUrl({
        NODE_ENV: 'production',
        DATABASE_CONNECTION: 'pooled',
        DATABASE_URL: pooled,
        DATABASE_URL_UNPOOLED: direct,
      }),
    ).toBe(pooled)
  })

  it('falls back to DATABASE_URL when the direct URL is missing or blank', () => {
    expect(resolveDatabaseUrl({ NODE_ENV: 'development', DATABASE_URL: pooled })).toBe(pooled)
    expect(
      resolveDatabaseUrl({
        NODE_ENV: 'development',
        DATABASE_URL: pooled,
        DATABASE_URL_UNPOOLED: ' ',
      }),
    ).toBe(pooled)
  })

  it('still requires DATABASE_URL', () => {
    expect(() =>
      resolveDatabaseUrl({ NODE_ENV: 'development', DATABASE_URL_UNPOOLED: direct }),
    ).toThrow('Missing required environment variable DATABASE_URL')
  })

  it('upgrades sslmode=require to verify-full and keeps the other parameters', () => {
    expect(
      resolveDatabaseUrl({
        NODE_ENV: 'production',
        DATABASE_URL: 'postgres://u:p@h/db?sslmode=require&channel_binding=require',
      }),
    ).toBe('postgres://u:p@h/db?sslmode=verify-full&channel_binding=require')
    expect(
      resolveDatabaseUrl({
        NODE_ENV: 'production',
        DATABASE_URL: 'postgres://u:p@h/db?channel_binding=require&sslmode=require',
      }),
    ).toBe('postgres://u:p@h/db?channel_binding=require&sslmode=verify-full')
  })
})

describe('getBlobToken', () => {
  it('returns the token when it is set', () => {
    expect(getBlobToken({ BLOB_READ_WRITE_TOKEN: ' token-for-tests ' })).toBe('token-for-tests')
  })

  it.each([undefined, '', '   '])('returns undefined when the token is %j', (value) => {
    expect(getBlobToken({ BLOB_READ_WRITE_TOKEN: value })).toBeUndefined()
  })
})

describe('getResendApiKey', () => {
  it('returns the key when it is set', () => {
    expect(getResendApiKey({ RESEND_API_KEY: ' key-for-tests ' })).toBe('key-for-tests')
  })

  it.each([undefined, '', '   '])('returns undefined when the key is %j', (value) => {
    expect(getResendApiKey({ RESEND_API_KEY: value })).toBeUndefined()
  })
})
