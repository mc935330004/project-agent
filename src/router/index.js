import { createRouter, createWebHistory } from 'vue-router'

import { useAuthStore } from '@/stores/auth'

const routes = [
  {
    path: '/',
    redirect: '/login',
  },
  {
    path: '/login',
    name: 'Login',
    component: () => import('@/views/login/LoginView.vue'),
    meta: {
      guest: true,
      title: '登录',
    },
  },
  {
    path: '/register',
    name: 'Register',
    component: () => import('@/views/register/RegisterView.vue'),
    meta: {
      guest: true,
      title: '账号申请',
    },
  },
  {
    path: '/dashboard',
    name: 'Dashboard',
    component: () => import('@/views/dashboard/DashboardView.vue'),
    meta: {
      requiresAuth: true,
      title: '成员与授权中心',
    },
  },
]

// 前端路由。后续要增加需要权限的页面时，在 meta.permission 写权限编码即可。
const router = createRouter({
  history: createWebHistory(),
  routes,
})

/**
 * 路由守卫。
 * 负责未登录拦截、刷新后恢复会话、以及前端权限判断。
 */
router.beforeEach(async (to) => {
  const authStore = useAuthStore()

  if (to.meta.requiresAuth) {
    if (!authStore.isLoggedIn) {
      return {
        path: '/login',
        query: { redirect: to.fullPath },
      }
    }

    const restored = await authStore.restoreSession()
    if (!restored) {
      return {
        path: '/login',
        query: { redirect: to.fullPath },
      }
    }

    if (to.meta.permission && !authStore.hasPermission(to.meta.permission)) {
      return '/dashboard'
    }
  }

  if (to.meta.guest && authStore.isLoggedIn) {
    return '/dashboard'
  }

  return true
})

// 根据当前路由标题更新浏览器标题。
router.afterEach((to) => {
  document.title = to.meta.title ? `${to.meta.title} - Agent 管理系统` : 'Agent 管理系统'
})

export default router
