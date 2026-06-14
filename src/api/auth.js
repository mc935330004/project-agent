import { isCaptchaMatch } from '@/utils/captcha'

import { request } from './http'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/**
 * 登录表单前端校验。
 * 先拦截空字段和验证码错误，避免无意义请求打到后端。
 */
export function validateLoginPayload(payload, expectedCaptcha) {
  const username = payload?.username?.trim()
  const password = payload?.password
  const captcha = payload?.captcha?.trim()

  if (!username) {
    return { valid: false, message: '请输入用户名' }
  }
  if (!password) {
    return { valid: false, message: '请输入密码' }
  }
  if (!captcha) {
    return { valid: false, message: '请输入验证码' }
  }
  if (expectedCaptcha && !isCaptchaMatch(captcha, expectedCaptcha)) {
    return { valid: false, message: '验证码错误' }
  }
  return { valid: true, message: '' }
}

/**
 * 账号申请表单前端校验。
 * 后端仍会二次校验，这里主要给用户即时反馈。
 */
export function validateRegisterPayload(payload, expectedCaptcha) {
  const username = payload?.username?.trim()
  const email = payload?.email?.trim()
  const password = payload?.password
  const confirmPassword = payload?.confirmPassword
  const captcha = payload?.captcha?.trim()

  if (!username) {
    return { valid: false, message: '请输入用户名' }
  }
  if (!email) {
    return { valid: false, message: '请输入邮箱' }
  }
  if (!EMAIL_PATTERN.test(email)) {
    return { valid: false, message: '请输入正确的邮箱地址' }
  }
  if (!password) {
    return { valid: false, message: '请输入密码' }
  }
  if (password.length < 6) {
    return { valid: false, message: '密码至少 6 位' }
  }
  if (!confirmPassword) {
    return { valid: false, message: '请再次输入密码' }
  }
  if (password !== confirmPassword) {
    return { valid: false, message: '两次输入的密码不一致' }
  }
  if (!captcha) {
    return { valid: false, message: '请输入验证码' }
  }
  if (expectedCaptcha && !isCaptchaMatch(captcha, expectedCaptcha)) {
    return { valid: false, message: '验证码错误' }
  }
  if (!payload?.agreement) {
    return { valid: false, message: '请先阅读并同意服务协议' }
  }
  return { valid: true, message: '' }
}

/**
 * 调用后端本地登录接口。
 * 前端字段 username 映射到后端 account，后端支持用户名/邮箱扩展。
 */
export async function login(payload) {
  const data = await request('/auth/login', {
    method: 'POST',
    body: {
      account: payload.username?.trim(),
      password: payload.password,
    },
  })

  return {
    token: data.token,
    tokenType: data.tokenType || 'Bearer',
    expiresIn: data.expiresIn,
    userInfo: normalizeUser(data.user),
  }
}

/**
 * 提交账号申请。
 * 后端返回 PENDING 用户，不返回 token，因此注册后不会自动登录。
 */
export async function register(payload) {
  const data = await request('/auth/register', {
    method: 'POST',
    body: {
      username: payload.username?.trim(),
      password: payload.password,
      displayName: payload.username?.trim(),
      email: payload.email?.trim(),
    },
  })
  return normalizeUser(data)
}

/**
 * 获取当前登录用户。
 * 页面刷新后路由守卫会调用它恢复用户、角色、权限。
 */
export async function getCurrentUser() {
  const data = await request('/auth/me')
  return normalizeUser(data)
}

/**
 * 退出登录。
 * 后端会删除 Redis 会话，前端随后清理 localStorage。
 */
export async function logout() {
  await request('/auth/logout', { method: 'POST' })
}

/**
 * 绑定 PM 系统 token。
 * 这是本地登录 token 和 PM 系统授权之间的桥。
 */
export async function bindPmToken(pmToken) {
  const data = await request('/auth/pm-token', {
    method: 'POST',
    body: { pmToken },
  })
  return normalizeUser(data)
}

/**
 * 统一把后端 UserView 转成前端组件使用的 userInfo。
 */
function normalizeUser(user = {}) {
  return {
    id: user.userId,
    username: user.username,
    name: user.displayName || user.username,
    email: user.email || '',
    status: user.status || '',
    roles: user.roles || [],
    permissions: user.permissions || [],
    pmTokenBound: Boolean(user.pmTokenBound),
  }
}
