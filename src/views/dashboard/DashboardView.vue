<template>
  <main class="dashboard-page">
    <section class="dashboard-card">
      <p class="dashboard-eyebrow">AI Agent Management Platform</p>
      <h1>欢迎进入 Agent 管理系统</h1>
      <p>这里是后台首页占位，后续可以继续扩展智能体列表、任务编排、运行监控和权限管理。</p>
      <el-button type="primary" @click="handleLogout">退出登录</el-button>
    </section>
  </main>
</template>

<script setup>
import { useRouter } from 'vue-router'

import { useAuthStore } from '@/stores/auth'

const router = useRouter()
const authStore = useAuthStore()

function handleLogout() {
  authStore.logout()
  router.replace('/login')
}
</script>

<style scoped>
.dashboard-page {
  display: grid;
  min-height: 100dvh;
  place-items: center;
  padding: 24px;
  background:
    radial-gradient(circle at 20% 20%, rgba(37, 99, 235, 0.22), transparent 32%),
    linear-gradient(135deg, #020617, #0f172a);
}

.dashboard-card {
  width: min(620px, 100%);
  padding: 36px;
  border: 1px solid rgba(125, 211, 252, 0.24);
  border-radius: 20px;
  color: #e2e8f0;
  background: rgba(15, 23, 42, 0.72);
  box-shadow: 0 24px 80px rgba(2, 6, 23, 0.42);
}

.dashboard-eyebrow {
  margin: 0 0 12px;
  color: #67e8f9;
  font-size: 13px;
  font-weight: 700;
}

.dashboard-card h1 {
  margin: 0 0 12px;
  color: #f8fafc;
}

.dashboard-card p {
  line-height: 1.8;
}
</style>
