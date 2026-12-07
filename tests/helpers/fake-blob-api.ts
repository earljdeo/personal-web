import { randomBytes } from 'node:crypto'
import { createServer, type IncomingMessage } from 'node:http'
import type { AddressInfo } from 'node:net'

/**
 * A stand-in for the Vercel Blob API on 127.0.0.1, so tests can run Payload's real Vercel Blob
 * adapter (production's upload path) without a network or a real store. Point `@vercel/blob` at
 * it with the VERCEL_BLOB_API_URL environment variable.
 *
 * It handles what the adapter uses: put, including Blob's random name suffix
 * ("logo.svg" is stored as "logo-<random>.svg"), and delete.
 */

/** Shaped like a Vercel Blob token so the adapter accepts it. Not a real credential. */
export const DUMMY_BLOB_TOKEN = ['vercel', 'blob', 'rw', 'teststore123', 'notarealsecret456'].join(
  '_',
)

export type StoredBlob = { pathname: string; contentType: string; body: Buffer }

export type FakeBlobApi = {
  url: string
  /** Everything stored, by pathname. */
  blobs: Map<string, StoredBlob>
  close: () => Promise<void>
}

async function readBody(request: IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = []
  for await (const chunk of request) chunks.push(Buffer.from(chunk))
  return Buffer.concat(chunks)
}

/** Blob's suffix is letters and digits, added before the extension. */
function withRandomSuffix(pathname: string): string {
  const suffix = randomBytes(24)
    .toString('base64url')
    .replace(/[^A-Za-z0-9]/g, '')
    .slice(0, 30)
  const dot = pathname.lastIndexOf('.')
  return dot > 0
    ? `${pathname.slice(0, dot)}-${suffix}${pathname.slice(dot)}`
    : `${pathname}-${suffix}`
}

export async function startFakeBlobApi(): Promise<FakeBlobApi> {
  const blobs = new Map<string, StoredBlob>()

  const server = createServer(async (request, response) => {
    const reply = (status: number, json: unknown) => {
      response.writeHead(status, { 'content-type': 'application/json' })
      response.end(JSON.stringify(json))
    }
    try {
      const body = await readBody(request)
      const url = new URL(request.url ?? '/', 'http://localhost')

      if (request.method === 'PUT' && url.pathname === '/') {
        const requested = url.searchParams.get('pathname') ?? ''
        const pathname =
          request.headers['x-add-random-suffix'] === '1' ? withRandomSuffix(requested) : requested
        const contentType = String(request.headers['x-content-type'] ?? 'application/octet-stream')
        blobs.set(pathname, { pathname, contentType, body })
        const blobUrl = `https://teststore123.public.blob.vercel-storage.com/${pathname}`
        return reply(200, {
          url: blobUrl,
          downloadUrl: `${blobUrl}?download=1`,
          pathname,
          contentType,
          contentDisposition: `inline; filename="${pathname}"`,
          etag: '"fake"',
        })
      }

      if (request.method === 'POST' && url.pathname === '/delete') {
        const { urls } = JSON.parse(body.toString('utf8')) as { urls: string[] }
        for (const blobUrl of urls) {
          blobs.delete(
            decodeURIComponent(new URL(blobUrl, 'https://blob.invalid').pathname.slice(1)),
          )
        }
        return reply(200, {})
      }

      reply(404, { error: { code: 'not_found', message: 'Not handled by the fake Blob API.' } })
    } catch {
      reply(400, {
        error: { code: 'bad_request', message: 'The fake Blob API could not read this.' },
      })
    }
  })

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address() as AddressInfo
  return {
    url: `http://127.0.0.1:${port}`,
    blobs,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  }
}
