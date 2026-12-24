import { randomBytes } from "node:crypto"
import { brotliDecompressSync, gunzipSync } from "node:zlib"

import { serve } from "srvx/node"
import { describe, expect, it, vi } from "vitest"

import { compressResponse } from "@/server/compression"

const PAGE = "<p>member</p>".repeat(500)

function requestAccepting(encoding: string, method = "GET"): Request {
  return new Request("http://localhost/", {
    method,
    headers: { "accept-encoding": encoding },
  })
}

function page(headers: Record<string, string> = {}): Response {
  return new Response(PAGE, {
    headers: { "content-type": "text/html; charset=utf-8", ...headers },
  })
}

async function bytes(response: Response): Promise<Buffer> {
  return Buffer.from(await response.arrayBuffer())
}

describe("compressResponse", () => {
  it("prefers brotli and falls back to gzip", async () => {
    const brotli = compressResponse(requestAccepting("gzip, br"), page())
    const gzip = compressResponse(requestAccepting("gzip, br;q=0"), page())

    expect(brotli.headers.get("content-encoding")).toBe("br")
    expect(brotliDecompressSync(await bytes(brotli)).toString()).toBe(PAGE)
    expect(gzip.headers.get("content-encoding")).toBe("gzip")
    expect(gunzipSync(await bytes(gzip)).toString()).toBe(PAGE)
  })

  it("keeps status and every cookie while fixing entity headers", () => {
    const original = page({ "content-length": "6500", etag: '"abc"' })
    original.headers.append("set-cookie", "a=1")
    original.headers.append("set-cookie", "b=2")

    const response = compressResponse(
      requestAccepting("br"),
      new Response(original.body, { status: 404, headers: original.headers }),
    )

    expect(response.status).toBe(404)
    expect(response.headers.getSetCookie()).toEqual(["a=1", "b=2"])
    expect(response.headers.get("content-length")).toBeNull()
    expect(response.headers.get("etag")).toBe('W/"abc"')
    expect(response.headers.get("vary")).toBe("Accept-Encoding")
  })

  it("delivers streamed chunks before the page finishes", async () => {
    const encoder = new TextEncoder()
    let finish = () => {}
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode("<html>shell"))
        finish = () => controller.close()
      },
    })
    const response = compressResponse(
      requestAccepting("gzip"),
      new Response(body, { headers: { "content-type": "text/html" } }),
    )

    // The source is still open, so this only resolves if the chunk was flushed.
    const reader = response.body!.getReader()
    const first = await reader.read()
    expect(first.done).toBe(false)
    finish()
    while (!(await reader.read()).done) {
      // drain
    }
  })

  it("stops producing the page when the client disconnects", async () => {
    const cancelled = vi.fn<() => void>()
    const server = serve({
      port: 0,
      hostname: "127.0.0.1",
      silent: true,
      fetch: (request) =>
        compressResponse(
          request,
          new Response(
            new ReadableStream({
              pull: (controller) => controller.enqueue(randomBytes(4096)),
              cancel: cancelled,
            }),
            { headers: { "content-type": "text/html" } },
          ),
        ),
    })
    await server.ready()

    const client = new AbortController()
    const response = await fetch(server.url!, { signal: client.signal })
    await response.body!.getReader().read()
    client.abort()

    await vi.waitFor(() => expect(cancelled).toHaveBeenCalled())
    await server.close(true)
  })

  it("leaves encoded, binary, small, and HEAD responses alone", () => {
    const untouched = [
      [requestAccepting("br"), page({ "content-encoding": "gzip" })],
      [requestAccepting("br"), page({ "content-type": "image/png" })],
      [requestAccepting("br"), page({ "content-length": "200" })],
      [requestAccepting("br", "HEAD"), page()],
      [requestAccepting("br"), new Response(null, { status: 304 })],
    ] as const

    for (const [request, response] of untouched) {
      expect(compressResponse(request, response)).toBe(response)
    }
  })
})
