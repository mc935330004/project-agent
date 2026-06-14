// 后端接口基础路径。开发环境默认走 Vite proxy，把 /agent-pm 转到 8999 后端服务。
export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/agent-pm').replace(/\/$/, '')

// localStorage key 集中定义，避免多个文件写错 key。
export const AUTH_TOKEN_KEY = 'agent_token'
export const AUTH_USER_KEY = 'agent_user'

/**
 * 统一 API 异常。
 * response/payload 会保留下来，后续页面如果要判断状态码可以直接读。
 */
export class ApiError extends Error {
  constructor(message, response, payload) {
    super(message)
    this.name = 'ApiError'
    this.response = response
    this.payload = payload
  }
}

/**
 * 清理本地登录缓存。
 * 收到 401 或用户主动退出时都会走这里。
 */
export function clearStoredAuth() {
  if (typeof localStorage === 'undefined') {
    return
  }
  localStorage.removeItem(AUTH_TOKEN_KEY)
  localStorage.removeItem(AUTH_USER_KEY)
}

/**
 * 统一请求方法。
 * 负责拼接 base url、自动携带本地登录 token、解析 AgentResult 响应。
 */
export async function request(path, options = {}) {
  const headers = new Headers(options.headers || {})
  const init = {
    ...options,
    headers,
  }

  // 本地登录 token 统一放入 Authorization 头；PM token 不在这里处理。
  const token = getStoredToken()
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  // 普通对象自动转 JSON；FormData/URLSearchParams 保持原样。
  if (isJsonBody(options.body)) {
    headers.set('Content-Type', 'application/json')
    init.body = JSON.stringify(options.body)
  }

  const response = await fetch(`${API_BASE_URL}${normalizePath(path)}`, init)
  const payload = await parsePayload(response)

  // token 过期时立即清理本地缓存，让路由守卫重新跳登录页。
  if (response.status === 401) {
    clearStoredAuth()
  }

  if (!response.ok) {
    throw new ApiError(payload?.msg || `请求失败(${response.status})`, response, payload)
  }

  // 后端 AgentResult 的 code 非 0 代表业务失败，例如账号未启用。
  if (payload && typeof payload.code === 'number' && payload.code !== 0) {
    throw new ApiError(payload.msg || '请求失败', response, payload)
  }

  if (payload && Object.prototype.hasOwnProperty.call(payload, 'data')) {
    return payload.data
  }
  return payload
}

/**
 * 从 localStorage 读取本地登录 token。
 */
export function getStoredToken() {
  if (typeof localStorage === 'undefined') {
    return ''
  }
  return localStorage.getItem(AUTH_TOKEN_KEY) || ''
}

/**
 * 允许调用方传 auth/login 或 /auth/login，两种写法都会被规范化。
 */
export function normalizePath(path) {
  return path.startsWith('/') ? path : `/${path}`
}

/**
 * 判断请求体是否可以自动 JSON.stringify。
 */
function isJsonBody(body) {
  if (!body || typeof body !== 'object') {
    return false
  }
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData
  const isUrlSearchParams = typeof URLSearchParams !== 'undefined' && body instanceof URLSearchParams
  return !isFormData && !isUrlSearchParams
}

/**
 * 解析响应体。
 * 后端大多返回 JSON；如果不是 JSON，也包装成 msg 方便展示。
 */
async function parsePayload(response) {
  const text = await response.text()
  if (!text) {
    return null
  }
  try {
    return JSON.parse(text)
  } catch {
    return { msg: text }
  }
}
