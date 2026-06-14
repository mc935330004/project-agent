import { defineStore } from 'pinia'

import { bindPmToken, getCurrentUser, logout as logoutRequest } from '@/api/auth'
import { AUTH_TOKEN_KEY, AUTH_USER_KEY, clearStoredAuth } from '@/api/http'

/**
 * 读取本地缓存的用户信息。
 * JSON 解析失败时返回 null，避免脏缓存影响页面启动。
 */
function readStoredUser() {
  if (typeof localStorage === 'undefined') {
    return null
  }
  try {
    return JSON.parse(localStorage.getItem(AUTH_USER_KEY) || 'null')
  } catch {
    return null
  }
}

/**
 * 读取本地登录 token。
 */
function readStoredToken() {
  if (typeof localStorage === 'undefined') {
    return ''
  }
  return localStorage.getItem(AUTH_TOKEN_KEY) || ''
}

/**
 * 保存用户信息缓存。
 * token 单独保存，方便 request() 自动读取。
 */
function persistUser(userInfo) {
  if (typeof localStorage === 'undefined') {
    return
  }
  localStorage.setItem(AUTH_USER_KEY, JSON.stringify(userInfo))
}

/**
 * 登录状态 Store。
 * token 是鉴权凭证，userInfo 是前端展示和路由权限判断的缓存。
 */
export const useAuthStore = defineStore('auth', {
  state: () => ({
    token: readStoredToken(),
    userInfo: readStoredUser(),
    restoring: false,
  }),
  getters: {
    // 是否有本地 token；token 是否有效由 restoreSession 再向后端确认。
    isLoggedIn: (state) => Boolean(state.token),
    // 当前用户角色列表。
    roles: (state) => state.userInfo?.roles || [],
    // 当前用户接口权限列表。
    permissions: (state) => state.userInfo?.permissions || [],
    // 是否已绑定 PM 系统授权。
    pmTokenBound: (state) => Boolean(state.userInfo?.pmTokenBound),
    // 前端路由或按钮可以用它判断是否展示。
    hasPermission: (state) => (permission) => {
      if (!permission) {
        return true
      }
      return state.userInfo?.permissions?.includes(permission) || false
    },
  },
  actions: {
    // 登录成功后保存 token 和用户信息。
    setLogin(payload) {
      this.token = payload.token
      this.setUser(payload.userInfo)
      localStorage.setItem(AUTH_TOKEN_KEY, payload.token)
    },
    // 更新用户缓存，绑定 PM token 后也会用到。
    setUser(userInfo) {
      this.userInfo = userInfo
      persistUser(userInfo)
    },
    // 清理全部登录状态。
    clearAuth() {
      this.token = ''
      this.userInfo = null
      clearStoredAuth()
    },
    // 页面刷新后恢复会话；token 失效时会自动清理并返回 false。
    async restoreSession() {
      if (!this.token || this.userInfo) {
        return Boolean(this.token)
      }
      this.restoring = true
      try {
        const user = await getCurrentUser()
        this.setUser(user)
        return true
      } catch {
        this.clearAuth()
        return false
      } finally {
        this.restoring = false
      }
    },
    // 退出登录：尽量通知后端删除 Redis 会话，最后一定清理本地状态。
    async logout() {
      const hasToken = Boolean(this.token)
      try {
        if (hasToken) {
          await logoutRequest()
        }
      } finally {
        this.clearAuth()
      }
    },
    // 绑定 PM token 后刷新当前用户视图。
    async bindPmToken(pmToken) {
      const user = await bindPmToken(pmToken)
      this.setUser(user)
      return user
    },
  },
})
