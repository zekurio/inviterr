import { Readable, Transform, pipeline } from "node:stream"
import { constants, createBrotliCompress, createGzip } from "node:zlib"

import { FastResponse } from "srvx/node"

const COMPRESSIBLE_TYPE =
  /^(?:text\/(?!event-stream)|application\/(?:json|javascript|xml|manifest\+json)|image\/svg\+xml)/i
// Below roughly one packet, compressing costs time without saving a round trip.
const MIN_COMPRESSIBLE_BYTES = 1024
const MAX_BATCH_BYTES = 256 * 1024

/**
 * Compresses dynamic responses (SSR pages, RPC and server-function JSON) so
 * deployments without a compressing proxy do not send hundreds of kilobytes of
 * repetitive markup. Static assets arrive here already encoded by the build and
 * pass through untouched.
 */
export function compressResponse(
  request: Request,
  response: Response,
): Response {
  if (!response.body || !isCompressible(request, response)) {
    return response
  }

  const headers = new Headers(response.headers)
  headers.append("vary", "Accept-Encoding")
  const encoding = selectEncoding(request.headers.get("accept-encoding"))
  if (!encoding) {
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    })
  }

  headers.set("content-encoding", encoding)
  headers.delete("content-length")
  // The encoded bytes differ, so a strong validator no longer holds.
  const etag = headers.get("etag")
  if (etag && !etag.startsWith("W/")) {
    headers.set("etag", `W/${etag}`)
  }

  // Flush after every chunk, so a streamed page still reaches the browser as
  // React renders it instead of waiting for the compressor's window to fill.
  const compressor =
    encoding === "br"
      ? createBrotliCompress({
          flush: constants.BROTLI_OPERATION_FLUSH,
          params: {
            [constants.BROTLI_PARAM_MODE]: constants.BROTLI_MODE_TEXT,
            [constants.BROTLI_PARAM_QUALITY]: 4,
          },
        })
      : createGzip({ flush: constants.Z_SYNC_FLUSH })
  // Failures destroy both streams, which aborts the response body. The callback
  // only keeps a client disconnect from surfacing as an uncaught exception.
  // DOM and Node declare the same stream class separately, hence the casts.
  const source = response.body as Parameters<typeof Readable.fromWeb>[0]
  pipeline(
    Readable.fromWeb(source),
    createChunkBatcher(),
    compressor,
    () => undefined,
  )

  // srvx pipes a Node stream to the socket without a detour through web streams.
  return new FastResponse(compressor as unknown as BodyInit, {
    status: response.status,
    statusText: response.statusText,
    headers,
  })
}

// React emits a finished page as a burst of chunks. Each one costs the compressor
// a thread-pool round trip, so chunks from the same tick go through together.
function createChunkBatcher(): Transform {
  let batch: Buffer[] = []
  let batchBytes = 0
  const emit = () => {
    if (batch.length === 0) return
    const chunk = Buffer.concat(batch)
    batch = []
    batchBytes = 0
    batcher.push(chunk)
  }
  const batcher = new Transform({
    transform(chunk: Buffer, _encoding, done) {
      if (batch.length === 0) setImmediate(emit)
      batch.push(chunk)
      batchBytes += chunk.length
      if (batchBytes >= MAX_BATCH_BYTES) emit()
      done()
    },
    flush(done) {
      emit()
      done()
    },
  })
  return batcher
}

function isCompressible(request: Request, response: Response): boolean {
  const length = response.headers.get("content-length")
  return (
    request.method !== "HEAD" &&
    response.status !== 206 &&
    !response.headers.has("content-encoding") &&
    !response.headers.get("cache-control")?.includes("no-transform") &&
    COMPRESSIBLE_TYPE.test(response.headers.get("content-type") ?? "") &&
    (length === null || Number(length) >= MIN_COMPRESSIBLE_BYTES)
  )
}

function selectEncoding(accepted: string | null): "br" | "gzip" | null {
  const encodings = new Set(
    (accepted ?? "")
      .toLowerCase()
      .split(",")
      .map((entry) => entry.split(";").map((part) => part.trim()))
      .filter(([, quality]) => !/^q=0(?:\.0*)?$/.test(quality ?? ""))
      .map(([name]) => name),
  )
  if (encodings.has("br")) return "br"
  return encodings.has("gzip") ? "gzip" : null
}
