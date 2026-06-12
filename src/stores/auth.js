import { defineStore } from 'pinia'

export const useAuthStore = defineStore('auth', {
  state: () => ({
    token: localStorage.getItem('agent_token') || '',
    userInfo: JSON.parse(localStorage.getItem('agent_user') || 'null'),
  }),
  getters: {
    isLoggedIn: (state) => Boolean(state.token),
  },
  actions: {
    setLogin(payload) {
      this.token = payload.token
      this.userInfo = payload.userInfo
      localStorage.setItem('agent_token', payload.token)
      localStorage.setItem('agent_user', JSON.stringify(payload.userInfo))
    },
    logout() {
      this.token = ''
      this.userInfo = null
      localStorage.removeItem('agent_token')
      localStorage.removeItem('agent_user')
    },
  },
})
