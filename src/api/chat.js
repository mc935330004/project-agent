import { API_BASE_URL, ApiError, clearStoredAuth, getStoredToken, normalizePath } from './http'

// 流式接口开发环境默认直连后端，避开 Vite proxy 对 SSE/chunked 结束处理不稳定的问题。
// 如果后端地址变化，可以在 .env 中配置 VITE_STREAM_API_BASE_URL 覆盖。
const DEFAULT_STREAM_API_BASE_URL = import.meta.env.DEV
  ? 'http://192.168.10.2:8999/agent-pm'
  : API_BASE_URL
const STREAM_API_BASE_URL = (
  import.meta.env.VITE_STREAM_API_BASE_URL ||
  DEFAULT_STREAM_API_BASE_URL
).replace(/\/$/, '')
const DEFAULT_STREAM_FIRST_CHUNK_TIMEOUT_MS = 60000
const DEFAULT_STREAM_IDLE_TIMEOUT_MS = 5000

/**
 * 调用后端智能助手流式接口。
 * 这里使用 fetch + ReadableStream，是因为 /ai/chat/stream 是 POST 请求，
 * EventSource 只能发 GET 请求，无法携带当前的提问 JSON。
 */
export async function streamAssistantChat(question, options = {}) {
  const response = await fetch(`${STREAM_API_BASE_URL}${normalizePath('/ai/chat/stream')}`, {
    method: 'POST',
    headers: buildStreamHeaders(),
    body: JSON.stringify({ question }),
    signal: options.signal,
  })

  // 本地登录 token 失效时清理缓存，交给页面或路由守卫重新登录。
  if (response.status === 401) {
    clearStoredAuth()
  }

  if (!response.ok) {
    throw await buildStreamError(response)
  }

  // 旧浏览器或异常代理场景下没有 body 时，退化成一次性文本展示。
  if (!response.body) {
    const text = await response.text()
    appendStreamChunk(text, options.onChunk)
    return
  }

  await readStreamBody(response.body, options.onChunk, {
    firstChunkTimeoutMs: options.firstChunkTimeoutMs || DEFAULT_STREAM_FIRST_CHUNK_TIMEOUT_MS,
    idleTimeoutMs: options.idleTimeoutMs || DEFAULT_STREAM_IDLE_TIMEOUT_MS,
  })
}

/**
 * 构造流式接口请求头。
 * Authorization 使用本地登录 token；PM token 由后端从当前会话绑定关系中读取。
 */
function buildStreamHeaders() {
  const headers = new Headers({
    Accept: 'text/event-stream',
    'Content-Type': 'application/json',
  })
  const token = getStoredToken()
  if (token) {
    headers.set('Authorization', `Bearer ${token}`)
  }
  return headers
}

/**
 * 逐块读取响应体，并把服务端推送的内容实时交给页面追加。
 */
async function readStreamBody(body, onChunk, timeoutOptions) {
  const reader = body.getReader()
  const decoder = new TextDecoder('utf-8')
  let buffer = ''
  let receivedAnyChunk = false

  while (true) {
    const timeoutMs = receivedAnyChunk
      ? timeoutOptions.idleTimeoutMs
      : timeoutOptions.firstChunkTimeoutMs
    const { value, done } = await readNextStreamChunk(reader, timeoutMs)
    if (done) {
      break
    }

    receivedAnyChunk = true
    buffer += decoder.decode(value, { stream: true })
    const drained = drainStreamBuffer(buffer)
    buffer = drained.rest
    drained.chunks.forEach((chunk) => appendStreamChunk(chunk, onChunk))
    if (drained.done) {
      await reader.cancel()
      return
    }
  }

  buffer += decoder.decode()
  const drained = drainStreamBuffer(buffer, true)
  drained.chunks.forEach((chunk) => appendStreamChunk(chunk, onChunk))
}

/**
 * 读取下一个流式片段。
 * 有些开发代理或旧后端会在最后一段之后不关闭连接，这里用空闲超时让页面能正常收尾。
 */
async function readNextStreamChunk(reader, timeoutMs) {
  let timeoutId = null
  const timeoutPromise = new Promise((_, reject) => {
    timeoutId = window.setTimeout(() => {
      reject(new StreamIdleTimeoutError())
    }, timeoutMs)
  })

  try {
    return await Promise.race([reader.read(), timeoutPromise])
  } catch (error) {
    if (error instanceof StreamIdleTimeoutError) {
      await reader.cancel().catch(() => {})
    }
    throw error
  } finally {
    window.clearTimeout(timeoutId)
  }
}

/**
 * 标识流式连接长时间没有新片段。
 * 组件会保留已展示内容，只结束 loading 状态。
 */
class StreamIdleTimeoutError extends Error {
  constructor() {
    super('流式连接空闲超时，已结束本次回复。')
    this.name = 'StreamIdleTimeoutError'
  }
}

/**
 * 解析服务端流式内容。
 * Spring 的 text/event-stream 通常会返回 data: xxx\n\n，这里去掉 SSE 包装；
 * 如果后端或代理直接传纯文本片段，也会原样透传给聊天气泡。
 */
function drainStreamBuffer(buffer, flush = false) {
  if (!looksLikeSse(buffer)) {
    return {
      chunks: buffer ? [buffer] : [],
      rest: '',
    }
  }

  let rest = buffer.replace(/\r\n/g, '\n')
  const chunks = []

  while (rest.includes('\n\n')) {
    const frameEnd = rest.indexOf('\n\n')
    const frame = rest.slice(0, frameEnd)
    rest = rest.slice(frameEnd + 2)
    const parsed = parseSseFrame(frame)
    if (parsed.done) {
      return { chunks, rest: '', done: true }
    }
    if (parsed.chunk) {
      chunks.push(parsed.chunk)
    }
  }

  if (flush && rest.trim()) {
    const parsed = parseSseFrame(rest)
    if (parsed.done) {
      return { chunks, rest: '', done: true }
    }
    chunks.push(parsed.chunk || rest)
    rest = ''
  }

  return { chunks, rest, done: false }
}

/**
 * 判断当前缓冲区是否像 SSE 协议，避免把普通文本误拆成事件。
 */
function looksLikeSse(buffer) {
  return /(^|\n)(data|event|id|retry):/.test(buffer)
}

/**
 * 解析一个 SSE frame，只取 data 行作为助手回复正文。
 */
function parseSseFrame(frame) {
  const data = frame
    .split('\n')
    .filter((line) => line.startsWith('data:'))
    .map((line) => line.slice(5).replace(/^ /, ''))
    .join('\n')

  if (data === '[DONE]') {
    return { chunk: '', done: true }
  }

  if (!data) {
    return { chunk: '', done: false }
  }
  return { chunk: data, done: false }
}

/**
 * 把有效片段交给组件；空片段不触发页面更新。
 */
function appendStreamChunk(chunk, onChunk) {
  if (!chunk) {
    return
  }
  onChunk?.(chunk)
}

/**
 * 将流式接口错误包装成统一 ApiError，方便页面直接展示错误信息。
 */
async function buildStreamError(response) {
  const text = await response.text()
  let payload = null

  try {
    payload = text ? JSON.parse(text) : null
  } catch {
    payload = { msg: text }
  }

  return new ApiError(payload?.msg || `聊天请求失败(${response.status})`, response, payload)
}
