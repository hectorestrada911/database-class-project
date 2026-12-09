// pdf.js 6 calls a few things older browsers don't have. Without them, dropping
// a resume throws "undefined is not a function" and the fit never starts.
// This runs on the page. The worker gets the same fixes in resume.ts.

const P = Promise as unknown as {
  withResolvers?: <T>() => {
    promise: Promise<T>
    resolve: (value: T | PromiseLike<T>) => void
    reject: (reason?: unknown) => void
  }
  try?: (fn: (...args: unknown[]) => unknown, ...args: unknown[]) => Promise<unknown>
}

if (typeof P.withResolvers !== 'function') {
  P.withResolvers = function <T>() {
    let resolve!: (value: T | PromiseLike<T>) => void
    let reject!: (reason?: unknown) => void
    const promise = new Promise<T>((res, rej) => {
      resolve = res
      reject = rej
    })
    return { promise, resolve, reject }
  }
}

if (typeof P.try !== 'function') {
  P.try = (fn, ...args) =>
    new Promise((resolve, reject) => {
      try {
        resolve(fn(...args))
      } catch (e) {
        reject(e)
      }
    })
}

const M = Math as unknown as { sumPrecise?: (values: Iterable<number>) => number }
if (typeof M.sumPrecise !== 'function') {
  M.sumPrecise = (values) => {
    let sum = 0
    for (const n of values) sum += Number(n) || 0
    return sum
  }
}

const U = URL as unknown as { parse?: (url: string, base?: string | URL) => URL | null }
if (typeof U.parse !== 'function') {
  U.parse = (url, base) => {
    try {
      return new URL(url, base)
    } catch {
      return null
    }
  }
}

// getTextContent does `for await` on a stream. Safari calls that
// "undefined is not a function (near '...e of t...')" when the stream has no iterator.
if (typeof ReadableStream !== 'undefined') {
  const proto = ReadableStream.prototype as unknown as { [Symbol.asyncIterator]?: unknown }
  if (typeof proto[Symbol.asyncIterator] !== 'function') {
    proto[Symbol.asyncIterator] = async function* (this: ReadableStream<unknown>) {
      const reader = this.getReader()
      try {
        for (;;) {
          const { done, value } = await reader.read()
          if (done) return
          yield value
        }
      } finally {
        reader.releaseLock()
      }
    }
  }
}
