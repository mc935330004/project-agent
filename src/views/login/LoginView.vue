<template>
  <main class="login-page">
    <div class="login-bg login-bg--cyan"></div>
    <div class="login-bg login-bg--violet"></div>
    <div class="login-grid"></div>
    <div class="login-particles" aria-hidden="true">
      <span v-for="item in 18" :key="item"></span>
    </div>

    <section class="login-shell" aria-label="Agent 管理系统登录">
      <aside class="login-visual">
        <div class="brand-pill">
          <el-icon><Monitor /></el-icon>
          Enterprise AI Console
        </div>

        <div class="ai-core" aria-hidden="true">
          <div class="ai-core__ring ai-core__ring--outer"></div>
          <div class="ai-core__ring ai-core__ring--middle"></div>
          <div class="ai-core__ring ai-core__ring--inner"></div>
          <div class="ai-core__chip">
            <el-icon><Connection /></el-icon>
          </div>
          <span class="node node--one"></span>
          <span class="node node--two"></span>
          <span class="node node--three"></span>
          <span class="node node--four"></span>
        </div>

        <div class="visual-copy">
          <p class="eyebrow">INTELLIGENT AGENT OPS</p>
          <h1>统一管理智能体、数据流与企业级自动化任务</h1>
          <p>
            面向后台管理场景的 AI Agent 控制台入口，聚焦安全登录、状态管理和后续系统扩展。
          </p>
        </div>

        <div class="metric-grid">
          <div class="metric-card">
            <span>Agent Nodes</span>
            <strong>128</strong>
          </div>
          <div class="metric-card">
            <span>Task Flow</span>
            <strong>96.8%</strong>
          </div>
          <div class="metric-card">
            <span>Realtime</span>
            <strong>24/7</strong>
          </div>
        </div>
      </aside>

      <section class="login-card">
        <div class="login-card__glow"></div>
        <div class="login-header">
          <div class="login-logo">
            <el-icon><DataLine /></el-icon>
          </div>
          <div>
            <h2>Agent 管理系统</h2>
            <p>AI Agent Management Platform</p>
          </div>
        </div>

        <el-alert
          v-if="errorMessage"
          class="login-alert"
          :title="errorMessage"
          type="error"
          show-icon
          :closable="false"
        />

        <el-form
          ref="loginFormRef"
          class="login-form"
          :model="form"
          :rules="rules"
          label-position="top"
          size="large"
          @keyup.enter="handleLogin"
        >
          <el-form-item label="用户名" prop="username">
            <el-input
              v-model.trim="form.username"
              autocomplete="username"
              placeholder="请输入用户名"
              :prefix-icon="User"
            />
          </el-form-item>

          <el-form-item label="密码" prop="password">
            <el-input
              v-model="form.password"
              autocomplete="current-password"
              placeholder="请输入密码"
              type="password"
              show-password
              :prefix-icon="Lock"
            />
          </el-form-item>

          <el-form-item label="验证码" prop="captcha">
            <div class="captcha-row">
              <el-input
                v-model.trim="form.captcha"
                autocomplete="off"
                maxlength="4"
                placeholder="请输入验证码"
                :prefix-icon="Key"
              />
              <button
                class="captcha-box"
                type="button"
                aria-label="刷新验证码"
                title="点击刷新验证码"
                @click="refreshCaptcha"
              >
                <span>{{ captchaText }}</span>
                <el-icon><Refresh /></el-icon>
              </button>
            </div>
          </el-form-item>

          <div class="form-options">
            <el-checkbox v-model="form.remember">记住密码</el-checkbox>
            <button class="link-button" type="button" @click="handleForgotPassword">忘记密码</button>
          </div>

          <el-button
            class="login-button"
            type="primary"
            :loading="loading"
            :disabled="loading"
            @click="handleLogin"
          >
            {{ loading ? '智能体网关校验中...' : '登录系统' }}
          </el-button>

          <p class="login-tip">演示账号：admin / 123456</p>
          <p class="switch-tip">还没有账号？<router-link to="/register">立即注册</router-link></p>
        </el-form>
      </section>
    </section>
  </main>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { Connection, DataLine, Key, Lock, Monitor, Refresh, User } from '@element-plus/icons-vue'

import { mockLogin, validateLoginPayload } from '@/api/auth'
import { generateCaptcha } from '@/utils/captcha'
import { useAuthStore } from '@/stores/auth'

const REMEMBER_KEY = 'agent_login_remember'

const router = useRouter()
const route = useRoute()
const authStore = useAuthStore()
const loginFormRef = ref()
const captchaText = ref('')
const loading = ref(false)
const errorMessage = ref('')

const form = reactive({
  username: '',
  password: '',
  captcha: '',
  remember: true,
})

const rules = {
  username: [{ required: true, message: '请输入用户名', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }],
  captcha: [{ required: true, message: '请输入验证码', trigger: 'blur' }],
}

function refreshCaptcha() {
  captchaText.value = generateCaptcha()
  form.captcha = ''
}

function restoreRememberedLogin() {
  const remembered = JSON.parse(localStorage.getItem(REMEMBER_KEY) || 'null')

  if (!remembered) {
    return
  }

  form.username = remembered.username || ''
  form.password = remembered.password || ''
  form.remember = true
}

function syncRememberedLogin() {
  if (!form.remember) {
    localStorage.removeItem(REMEMBER_KEY)
    return
  }

  localStorage.setItem(
    REMEMBER_KEY,
    JSON.stringify({
      username: form.username,
      password: form.password,
    }),
  )
}

function handleForgotPassword() {
  ElMessage.info('请联系系统管理员重置密码')
}

async function handleLogin() {
  if (loading.value) {
    return
  }

  errorMessage.value = ''

  try {
    await loginFormRef.value.validate()
  } catch {
    return
  }

  const validation = validateLoginPayload(form, captchaText.value)
  if (!validation.valid) {
    errorMessage.value = validation.message
    if (validation.message === '验证码错误') {
      refreshCaptcha()
    }
    return
  }

  loading.value = true

  try {
    const result = await mockLogin(form)
    syncRememberedLogin()
    authStore.setLogin(result)
    ElMessage.success('登录成功，正在进入管理后台')
    router.replace(route.query.redirect || '/dashboard')
  } catch (error) {
    errorMessage.value = error.message || '登录失败，请稍后重试'
    refreshCaptcha()
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  restoreRememberedLogin()
  refreshCaptcha()
})
</script>

<style scoped>
.login-page {
  position: relative;
  min-height: 100dvh;
  overflow: hidden;
  background:
    radial-gradient(circle at 18% 16%, rgba(29, 78, 216, 0.28), transparent 34%),
    radial-gradient(circle at 82% 24%, rgba(124, 58, 237, 0.28), transparent 32%),
    linear-gradient(135deg, #020617 0%, #07111f 46%, #0a1021 100%);
  color: #e5f6ff;
}

.login-bg {
  position: absolute;
  width: 36vw;
  height: 36vw;
  min-width: 320px;
  min-height: 320px;
  border-radius: 999px;
  filter: blur(24px);
  opacity: 0.55;
  pointer-events: none;
}

.login-bg--cyan {
  left: -12%;
  bottom: 2%;
  background: radial-gradient(circle, rgba(34, 211, 238, 0.45), transparent 65%);
  animation: floatGlow 8s ease-in-out infinite;
}

.login-bg--violet {
  right: -10%;
  top: -8%;
  background: radial-gradient(circle, rgba(139, 92, 246, 0.5), transparent 64%);
  animation: floatGlow 10s ease-in-out infinite reverse;
}

.login-grid {
  position: absolute;
  inset: 0;
  opacity: 0.34;
  background-image:
    linear-gradient(rgba(96, 165, 250, 0.14) 1px, transparent 1px),
    linear-gradient(90deg, rgba(96, 165, 250, 0.14) 1px, transparent 1px);
  background-size: 48px 48px;
  mask-image: radial-gradient(circle at center, #000 0%, transparent 78%);
}

.login-particles {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.login-particles span {
  position: absolute;
  width: 3px;
  height: 3px;
  border-radius: 999px;
  background: #67e8f9;
  box-shadow: 0 0 18px rgba(103, 232, 249, 0.9);
  animation: particleDrift 7s linear infinite;
}

.login-particles span:nth-child(1) { left: 8%; top: 18%; animation-delay: -1s; }
.login-particles span:nth-child(2) { left: 16%; top: 74%; animation-delay: -3s; }
.login-particles span:nth-child(3) { left: 24%; top: 36%; animation-delay: -5s; }
.login-particles span:nth-child(4) { left: 32%; top: 82%; animation-delay: -2s; }
.login-particles span:nth-child(5) { left: 42%; top: 24%; animation-delay: -6s; }
.login-particles span:nth-child(6) { left: 48%; top: 62%; animation-delay: -4s; }
.login-particles span:nth-child(7) { left: 58%; top: 14%; animation-delay: -2.6s; }
.login-particles span:nth-child(8) { left: 66%; top: 48%; animation-delay: -7s; }
.login-particles span:nth-child(9) { left: 78%; top: 29%; animation-delay: -1.7s; }
.login-particles span:nth-child(10) { left: 88%; top: 68%; animation-delay: -3.8s; }
.login-particles span:nth-child(11) { left: 12%; top: 52%; animation-delay: -4.6s; }
.login-particles span:nth-child(12) { left: 72%; top: 84%; animation-delay: -5.4s; }
.login-particles span:nth-child(13) { left: 92%; top: 18%; animation-delay: -2.2s; }
.login-particles span:nth-child(14) { left: 38%; top: 8%; animation-delay: -6.4s; }
.login-particles span:nth-child(15) { left: 54%; top: 76%; animation-delay: -0.8s; }
.login-particles span:nth-child(16) { left: 86%; top: 42%; animation-delay: -4.2s; }
.login-particles span:nth-child(17) { left: 6%; top: 88%; animation-delay: -3.4s; }
.login-particles span:nth-child(18) { left: 62%; top: 6%; animation-delay: -5.8s; }

.login-shell {
  position: relative;
  z-index: 1;
  display: grid;
  grid-template-columns: minmax(0, 1.1fr) minmax(380px, 460px);
  gap: 40px;
  width: min(1180px, calc(100% - 48px));
  min-height: 100dvh;
  margin: 0 auto;
  align-items: center;
  padding: 48px 0;
}

.login-visual {
  position: relative;
  min-height: 620px;
  padding: 34px;
  border: 1px solid rgba(125, 211, 252, 0.2);
  border-radius: 28px;
  overflow: hidden;
  background:
    linear-gradient(135deg, rgba(15, 23, 42, 0.44), rgba(30, 41, 59, 0.12)),
    radial-gradient(circle at 28% 30%, rgba(34, 211, 238, 0.16), transparent 34%);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08);
}

.login-visual::before,
.login-visual::after {
  content: '';
  position: absolute;
  inset: auto;
  pointer-events: none;
}

.login-visual::before {
  left: -20%;
  top: 22%;
  width: 140%;
  height: 1px;
  background: linear-gradient(90deg, transparent, rgba(34, 211, 238, 0.42), transparent);
  transform: rotate(-18deg);
}

.login-visual::after {
  right: -16%;
  bottom: 14%;
  width: 58%;
  height: 58%;
  border: 1px solid rgba(96, 165, 250, 0.28);
  border-radius: 50%;
  box-shadow: 0 0 60px rgba(37, 99, 235, 0.22);
}

.brand-pill {
  position: relative;
  z-index: 1;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 36px;
  padding: 0 14px;
  border: 1px solid rgba(103, 232, 249, 0.26);
  border-radius: 999px;
  background: rgba(8, 47, 73, 0.42);
  color: #bfdbfe;
  font-size: 13px;
}

.ai-core {
  position: relative;
  width: min(420px, 78%);
  aspect-ratio: 1;
  margin: 32px auto 18px;
}

.ai-core__ring,
.ai-core__chip,
.node {
  position: absolute;
  border-radius: 50%;
}

.ai-core__ring {
  inset: 0;
  border: 1px solid rgba(125, 211, 252, 0.3);
  box-shadow: 0 0 46px rgba(59, 130, 246, 0.22);
  animation: rotateRing 18s linear infinite;
}

.ai-core__ring--middle {
  inset: 14%;
  border-style: dashed;
  animation-duration: 14s;
  animation-direction: reverse;
}

.ai-core__ring--inner {
  inset: 28%;
  border-color: rgba(168, 85, 247, 0.4);
  animation-duration: 11s;
}

.ai-core__chip {
  inset: 38%;
  display: grid;
  place-items: center;
  background:
    radial-gradient(circle at 35% 25%, rgba(255, 255, 255, 0.22), transparent 24%),
    linear-gradient(135deg, rgba(34, 211, 238, 0.9), rgba(124, 58, 237, 0.88));
  color: #ecfeff;
  font-size: 44px;
  box-shadow: 0 0 48px rgba(34, 211, 238, 0.5);
}

.node {
  width: 14px;
  height: 14px;
  background: #67e8f9;
  box-shadow: 0 0 18px rgba(103, 232, 249, 0.9);
}

.node--one { left: 17%; top: 19%; }
.node--two { right: 13%; top: 34%; background: #a78bfa; box-shadow: 0 0 18px rgba(167, 139, 250, 0.9); }
.node--three { left: 25%; bottom: 13%; }
.node--four { right: 26%; bottom: 18%; background: #60a5fa; }

.visual-copy {
  position: relative;
  z-index: 1;
  max-width: 620px;
}

.eyebrow {
  margin: 0 0 12px;
  color: #67e8f9;
  font-size: 12px;
  font-weight: 700;
}

.visual-copy h1 {
  max-width: 680px;
  margin: 0;
  color: #f8fafc;
  font-size: clamp(34px, 4.2vw, 58px);
  line-height: 1.08;
  font-weight: 800;
}

.visual-copy p:last-child {
  max-width: 560px;
  margin: 18px 0 0;
  color: #b6c6e3;
  font-size: 16px;
  line-height: 1.8;
}

.metric-grid {
  position: relative;
  z-index: 1;
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 14px;
  margin-top: 34px;
}

.metric-card {
  padding: 16px;
  border: 1px solid rgba(148, 163, 184, 0.18);
  border-radius: 18px;
  background: rgba(15, 23, 42, 0.42);
  backdrop-filter: blur(16px);
}

.metric-card span {
  display: block;
  color: #93a4be;
  font-size: 12px;
}

.metric-card strong {
  display: block;
  margin-top: 8px;
  color: #e0f2fe;
  font-size: 22px;
}

.login-card {
  position: relative;
  overflow: hidden;
  padding: 38px;
  border: 1px solid rgba(147, 197, 253, 0.28);
  border-radius: 24px;
  background: linear-gradient(145deg, rgba(15, 23, 42, 0.72), rgba(15, 23, 42, 0.42));
  box-shadow:
    0 28px 90px rgba(2, 6, 23, 0.52),
    inset 0 1px 0 rgba(255, 255, 255, 0.1);
  backdrop-filter: blur(22px);
}

.login-card__glow {
  position: absolute;
  inset: -1px;
  pointer-events: none;
  background:
    linear-gradient(120deg, transparent 0 22%, rgba(34, 211, 238, 0.16) 36%, transparent 52%),
    radial-gradient(circle at 88% 2%, rgba(124, 58, 237, 0.34), transparent 34%);
}

.login-header {
  position: relative;
  display: flex;
  gap: 16px;
  align-items: center;
  margin-bottom: 26px;
}

.login-logo {
  display: grid;
  place-items: center;
  width: 56px;
  height: 56px;
  border: 1px solid rgba(103, 232, 249, 0.42);
  border-radius: 18px;
  background: linear-gradient(135deg, rgba(14, 165, 233, 0.28), rgba(124, 58, 237, 0.3));
  color: #a5f3fc;
  font-size: 28px;
  box-shadow: 0 0 30px rgba(34, 211, 238, 0.22);
}

.login-header h2 {
  margin: 0;
  color: #f8fafc;
  font-size: 28px;
  line-height: 1.2;
}

.login-header p {
  margin: 6px 0 0;
  color: #91a4c4;
  font-size: 14px;
}

.login-alert {
  margin-bottom: 18px;
}

.login-form {
  position: relative;
}

.login-form :deep(.el-form-item__label) {
  color: #cbd5e1;
  font-weight: 600;
}

.login-form :deep(.el-input__wrapper) {
  min-height: 48px;
  border: 1px solid rgba(148, 163, 184, 0.18);
  border-radius: 14px;
  background: rgba(2, 6, 23, 0.32);
  box-shadow: none;
  transition: border-color 0.2s ease, box-shadow 0.2s ease, background 0.2s ease;
}

.login-form :deep(.el-input__wrapper.is-focus),
.login-form :deep(.el-input__wrapper:hover) {
  border-color: rgba(34, 211, 238, 0.72);
  background: rgba(8, 47, 73, 0.26);
  box-shadow:
    0 0 0 3px rgba(34, 211, 238, 0.12),
    0 0 22px rgba(34, 211, 238, 0.16);
}

.login-form :deep(.el-input__inner) {
  color: #f8fafc;
}

.login-form :deep(.el-input__inner::placeholder) {
  color: #64748b;
}

.login-form :deep(.el-input__prefix),
.login-form :deep(.el-input__suffix) {
  color: #67e8f9;
}

.captcha-row {
  display: grid;
  grid-template-columns: 1fr 128px;
  gap: 12px;
  width: 100%;
}

.captcha-box {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 48px;
  border: 1px solid rgba(103, 232, 249, 0.34);
  border-radius: 14px;
  overflow: hidden;
  color: #e0f2fe;
  background:
    linear-gradient(135deg, rgba(6, 182, 212, 0.16), rgba(124, 58, 237, 0.2)),
    repeating-linear-gradient(-12deg, rgba(255, 255, 255, 0.06) 0 2px, transparent 2px 7px);
  cursor: pointer;
  font-weight: 800;
  font-size: 18px;
  transition: transform 0.18s ease, border-color 0.2s ease, box-shadow 0.2s ease;
}

.captcha-box:hover,
.captcha-box:focus-visible {
  border-color: rgba(34, 211, 238, 0.82);
  box-shadow: 0 0 24px rgba(34, 211, 238, 0.2);
  transform: translateY(-1px);
  outline: none;
}

.captcha-box span {
  font-family: 'SFMono-Regular', Consolas, 'Liberation Mono', monospace;
}

.form-options {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin: 4px 0 22px;
}

.form-options :deep(.el-checkbox__label) {
  color: #b6c6e3;
}

.form-options :deep(.el-checkbox__input.is-checked .el-checkbox__inner) {
  border-color: #22d3ee;
  background-color: #22d3ee;
}

.link-button {
  min-height: 32px;
  border: 0;
  padding: 0;
  color: #67e8f9;
  background: transparent;
  cursor: pointer;
}

.link-button:hover,
.link-button:focus-visible {
  color: #bfdbfe;
  outline: none;
}

.login-button {
  width: 100%;
  min-height: 50px;
  border: 0;
  border-radius: 15px;
  background: linear-gradient(90deg, #2563eb, #06b6d4, #7c3aed);
  background-size: 200% 100%;
  box-shadow: 0 16px 36px rgba(37, 99, 235, 0.32);
  font-size: 16px;
  font-weight: 700;
  transition: transform 0.18s ease, box-shadow 0.2s ease, background-position 0.3s ease;
}

.login-button:hover,
.login-button:focus-visible {
  background-position: 100% 0;
  box-shadow:
    0 18px 42px rgba(34, 211, 238, 0.3),
    0 0 30px rgba(124, 58, 237, 0.28);
  transform: translateY(-1px);
}

.login-tip {
  margin: 16px 0 0;
  color: #7890b2;
  font-size: 13px;
  text-align: center;
}

.switch-tip {
  margin: 10px 0 0;
  color: #91a4c4;
  font-size: 14px;
  text-align: center;
}

.switch-tip a {
  color: #67e8f9;
  font-weight: 700;
  text-decoration: none;
}

.switch-tip a:hover,
.switch-tip a:focus-visible {
  color: #bfdbfe;
  outline: none;
}

@keyframes floatGlow {
  0%,
  100% {
    transform: translate3d(0, 0, 0) scale(1);
  }
  50% {
    transform: translate3d(18px, -14px, 0) scale(1.05);
  }
}

@keyframes particleDrift {
  0% {
    transform: translate3d(0, 0, 0);
    opacity: 0.2;
  }
  50% {
    opacity: 1;
  }
  100% {
    transform: translate3d(28px, -42px, 0);
    opacity: 0.2;
  }
}

@keyframes rotateRing {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 980px) {
  .login-shell {
    grid-template-columns: 1fr;
    width: min(620px, calc(100% - 32px));
    gap: 24px;
  }

  .login-visual {
    min-height: auto;
  }

  .ai-core {
    width: min(320px, 76%);
  }
}

@media (max-width: 640px) {
  .login-shell {
    width: calc(100% - 28px);
    padding: 24px 0;
  }

  .login-visual {
    display: none;
  }

  .login-card {
    padding: 26px 18px;
    border-radius: 20px;
  }

  .login-header {
    align-items: flex-start;
  }

  .login-header h2 {
    font-size: 24px;
  }

  .captcha-row {
    grid-template-columns: 1fr;
  }
}

@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    scroll-behavior: auto !important;
    transition-duration: 0.01ms !important;
  }
}
</style>
