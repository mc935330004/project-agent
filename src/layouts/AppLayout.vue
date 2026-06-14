<template>
  <main class="app-layout" aria-label="Agent 项目成员与授权后台">
    <section class="app-shell">
      <header class="app-header">
        <div>
          <p class="app-eyebrow">Agent Access Operations</p>
          <h1>{{ pageTitle }}</h1>
          <p>{{ pageDescription }}</p>
        </div>

        <div class="current-user-card" aria-label="当前账号">
          <span class="current-user-avatar">{{ currentUserInitial }}</span>
          <div class="current-user-main">
            <strong>{{ currentUserName }}</strong>
            <span>当前账号 · 已登录</span>
          </div>
          <span class="current-user-status">
            <i></i>
            在线
          </span>
          <el-button class="logout-button" type="primary" link @click="handleLogout">退出</el-button>
        </div>
      </header>

      <section class="workspace-grid">
        <aside class="side-nav" aria-label="系统模块导航">
          <div class="nav-heading">
            <p>MODULES</p>
            <h2>模块导航</h2>
          </div>

          <nav class="nav-list">
            <button
              v-for="item in navItems"
              :key="item.key"
              class="nav-item"
              :class="{
                'is-active': item.key === activeModule,
                'is-disabled': !item.available,
              }"
              type="button"
              :disabled="!item.available"
              @click="selectModule(item)"
            >
              <span class="nav-icon">
                <el-icon><component :is="item.icon" /></el-icon>
              </span>
              <span class="nav-copy">
                <strong>{{ item.label }}</strong>
                <small>{{ item.description }}</small>
              </span>
              <el-tag v-if="!item.available" size="small" type="info" effect="light">即将上线</el-tag>
            </button>
          </nav>
        </aside>

        <section class="content-panel">
          <slot />
        </section>
      </section>
    </section>
  </main>
</template>

<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { ChatDotRound, Collection, Cpu, DocumentCopy, User } from '@element-plus/icons-vue'

import { useAuthStore } from '@/stores/auth'

const props = defineProps({
  activeModule: {
    type: String,
    required: true,
  },
})

const emit = defineEmits(['update:activeModule'])

const router = useRouter()
const authStore = useAuthStore()

const navItems = [
  {
    key: 'users',
    label: '成员管理',
    description: '账号、角色与授权',
    icon: User,
    available: true,
    title: 'Agent 项目成员与授权中心',
    subtitle: '面向 Agent 项目协作，统一管理成员账号、角色权限与当前登录账号的 PM Token 授权。',
  },
  {
    key: 'assistant',
    label: '智能助手',
    description: '对话、问答与建议',
    icon: ChatDotRound,
    available: true,
    title: '智能助手',
    subtitle: '以 ChatGPT 式对话体验辅助处理 Agent 项目协作、成员权限和 PM 授权问题。',
  },
  {
    key: 'rag',
    label: 'RAG 知识库',
    description: '文档、索引与检索',
    icon: Collection,
    available: true,
    title: 'RAG 知识库配置中心',
    subtitle: '管理业务文档入库、权限可见范围、索引发布状态与知识库检索参数。',
  },
  {
    key: 'agents',
    label: '智能体配置',
    description: '模板、参数与发布',
    icon: Cpu,
    available: false,
    title: '智能体配置',
    subtitle: '维护智能体模板、运行参数与知识库绑定。',
  },
  {
    key: 'projects',
    label: '项目配置',
    description: '结构、流程与任务',
    icon: DocumentCopy,
    available: false,
    title: '项目配置',
    subtitle: '管理项目模板、任务编排与团队协作配置。',
  },
]

const currentUserName = computed(
  () => authStore.userInfo?.name || authStore.userInfo?.username || '当前用户',
)

const currentUserInitial = computed(() => currentUserName.value.slice(0, 1))

const activeNavItem = computed(() => {
  return navItems.find((item) => item.key === props.activeModule) || navItems[0]
})

const pageTitle = computed(() => activeNavItem.value.title)
const pageDescription = computed(() => activeNavItem.value.subtitle)

function selectModule(item) {
  if (!item.available) {
    return
  }
  emit('update:activeModule', item.key)
}

async function handleLogout() {
  await authStore.logout()
  router.replace('/login')
}
</script>

<style scoped>
.app-layout {
  min-width: 1280px;
  min-height: 100dvh;
  padding: 18px 20px 28px;
  background:
    radial-gradient(circle at 50% 0%, rgba(20, 184, 166, 0.12), transparent 32%),
    linear-gradient(180deg, #f8fbfc 0%, #eef3f7 100%);
  color: #0f172a;
}

.app-layout::before {
  content: '';
  position: fixed;
  inset: 0;
  pointer-events: none;
  background-image:
    linear-gradient(rgba(15, 23, 42, 0.04) 1px, transparent 1px),
    linear-gradient(90deg, rgba(15, 23, 42, 0.04) 1px, transparent 1px);
  background-size: 42px 42px;
  mask-image: linear-gradient(180deg, #000 0%, transparent 82%);
}

.app-shell {
  position: relative;
  z-index: 1;
  width: 100%;
  margin: 0 auto;
}

.app-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 28px;
  margin-bottom: 14px;
  padding: 11px 16px;
  border: 1px solid rgba(15, 23, 42, 0.08);
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.9);
  box-shadow: 0 10px 32px rgba(15, 23, 42, 0.06);
}

.app-eyebrow,
.app-header h1,
.app-header p,
.nav-heading p,
.nav-heading h2 {
  margin: 0;
}

.app-eyebrow,
.nav-heading p {
  color: #0f766e;
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.app-header h1 {
  margin-top: 5px;
  font-size: 24px;
  line-height: 1.2;
}

.app-header p:not(.app-eyebrow) {
  margin-top: 6px;
  max-width: 620px;
  color: #64748b;
  font-size: 13px;
}

.current-user-card {
  display: grid;
  grid-template-columns: 32px minmax(0, 1fr) auto auto;
  align-items: center;
  gap: 9px;
  min-width: 340px;
  padding: 6px 9px;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  background: #f8fafc;
}

.current-user-main {
  min-width: 0;
}

.current-user-main span {
  display: block;
  color: #64748b;
  font-size: 12px;
}

.current-user-main strong {
  display: block;
  overflow: hidden;
  color: #0f172a;
  font-size: 14px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.current-user-avatar {
  display: grid;
  width: 32px;
  height: 32px;
  place-items: center;
  border-radius: 8px;
  color: #0f766e;
  background: #ccfbf1;
  font-size: 14px;
  font-weight: 800;
}

.current-user-status {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 8px;
  border-radius: 999px;
  color: #0f766e;
  background: #ecfdf5;
  font-size: 12px;
  font-weight: 700;
  white-space: nowrap;
}

.current-user-status i {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: #14b8a6;
}

.logout-button {
  min-width: auto;
  padding: 0 4px;
  font-weight: 700;
}

.workspace-grid {
  display: grid;
  grid-template-columns: 248px minmax(0, 1fr);
  gap: 18px;
  align-items: start;
}

.side-nav {
  border: 1px solid rgba(15, 23, 42, 0.08);
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.96);
  box-shadow: 0 18px 54px rgba(15, 23, 42, 0.09);
}

.side-nav {
  position: sticky;
  top: 24px;
  padding: 18px;
}

.nav-heading h2 {
  margin-top: 6px;
  font-size: 18px;
  line-height: 1.25;
}

.nav-list {
  display: grid;
  gap: 10px;
  margin-top: 16px;
}

.nav-item {
  display: grid;
  grid-template-columns: 40px minmax(0, 1fr) auto;
  gap: 10px;
  align-items: center;
  width: 100%;
  padding: 12px;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  color: inherit;
  background: #fff;
  cursor: pointer;
  text-align: left;
  transition:
    border-color 0.18s ease,
    box-shadow 0.18s ease,
    transform 0.18s ease,
    background 0.18s ease;
}

.nav-item:hover:not(.is-disabled),
.nav-item.is-active {
  border-color: #14b8a6;
  box-shadow: 0 10px 26px rgba(15, 118, 110, 0.12);
  transform: translateY(-1px);
}

.nav-item.is-active {
  background: #f0fdfa;
}

.nav-item.is-disabled {
  cursor: not-allowed;
  opacity: 0.72;
}

.nav-icon {
  display: grid;
  width: 40px;
  height: 40px;
  place-items: center;
  border-radius: 8px;
  color: #0f766e;
  background: #ccfbf1;
  font-size: 18px;
}

.nav-copy {
  display: grid;
  gap: 4px;
  min-width: 0;
}

.nav-copy strong {
  color: #0f172a;
  font-size: 14px;
}

.nav-copy small {
  color: #64748b;
  font-size: 12px;
  line-height: 1.4;
}

.content-panel {
  min-width: 0;
  min-height: 660px;
}
</style>
