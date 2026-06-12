<template>
  <main class="register-page">
    <div class="register-bg register-bg--cyan"></div>
    <div class="register-bg register-bg--violet"></div>
    <div class="register-grid"></div>
    <div class="register-particles" aria-hidden="true">
      <span v-for="item in 20" :key="item"></span>
    </div>

    <section class="register-shell" aria-label="Agent 管理系统注册">
      <aside class="register-visual">
        <div class="brand-pill">
          <el-icon><Cpu /></el-icon>
          Agent Identity Center
        </div>

        <div class="data-panel" aria-hidden="true">
          <div class="data-panel__header">
            <span></span>
            <span></span>
            <span></span>
          </div>
          <div class="identity-orbit">
            <div class="orbit orbit--outer"></div>
            <div class="orbit orbit--middle"></div>
            <div class="identity-core">
              <el-icon><CircleCheck /></el-icon>
            </div>
            <span class="agent-node agent-node--one"></span>
            <span class="agent-node agent-node--two"></span>
            <span class="agent-node agent-node--three"></span>
          </div>
          <div class="scan-lines">
            <i></i>
            <i></i>
            <i></i>
          </div>
        </div>

        <div class="visual-copy">
          <p class="eyebrow">SECURE AGENT ONBOARDING</p>
          <h1>创建你的智能体控制台身份</h1>
          <p>注册后即可进入后台框架，后续可扩展组织、角色、权限和智能体工作流配置。</p>
        </div>
      </aside>

      <section class="register-card">
        <div class="register-card__glow"></div>
        <div class="register-header">
          <div class="register-logo">
            <el-icon><DataLine /></el-icon>
          </div>
          <div>
            <h2>创建账号</h2>
            <p>Join AI Agent Management Platform</p>
          </div>
        </div>

        <el-alert
          v-if="errorMessage"
          class="register-alert"
          :title="errorMessage"
          type="error"
          show-icon
          :closable="false"
        />

        <el-form
          ref="registerFormRef"
          class="register-form"
          :model="form"
          :rules="rules"
          label-position="top"
          size="large"
          @keyup.enter="handleRegister"
        >
          <el-form-item label="用户名" prop="username">
            <el-input
              v-model.trim="form.username"
              autocomplete="username"
              placeholder="请输入用户名"
              :prefix-icon="User"
            />
          </el-form-item>

          <el-form-item label="邮箱" prop="email">
            <el-input
              v-model.trim="form.email"
              autocomplete="email"
              placeholder="请输入邮箱"
              type="email"
              :prefix-icon="Message"
            />
          </el-form-item>

          <el-form-item label="密码" prop="password">
            <el-input
              v-model="form.password"
              autocomplete="new-password"
              placeholder="请输入密码"
              type="password"
              show-password
              :prefix-icon="Lock"
            />
          </el-form-item>

          <el-form-item label="确认密码" prop="confirmPassword">
            <el-input
              v-model="form.confirmPassword"
              autocomplete="new-password"
              placeholder="请再次输入密码"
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

          <el-form-item class="agreement-item" prop="agreement">
            <el-checkbox v-model="form.agreement">
              我已阅读并同意
              <button class="inline-link" type="button" @click.stop="showAgreement">服务协议</button>
            </el-checkbox>
          </el-form-item>

          <el-button
            class="register-button"
            type="primary"
            :loading="loading"
            :disabled="loading"
            @click="handleRegister"
          >
            {{ loading ? '正在创建智能体身份...' : '注册并进入系统' }}
          </el-button>

          <p class="switch-tip">已有账号？<router-link to="/login">返回登录</router-link></p>
        </el-form>
      </section>
    </section>
  </main>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import {
  CircleCheck,
  Cpu,
  DataLine,
  Key,
  Lock,
  Message,
  Refresh,
  User,
} from '@element-plus/icons-vue'

import { mockRegister, validateRegisterPayload } from '@/api/auth'
import { useAuthStore } from '@/stores/auth'
import { generateCaptcha } from '@/utils/captcha'

const router = useRouter()
const authStore = useAuthStore()
const registerFormRef = ref()
const captchaText = ref('')
const loading = ref(false)
const errorMessage = ref('')

const form = reactive({
  username: '',
  email: '',
  password: '',
  confirmPassword: '',
  captcha: '',
  agreement: false,
})

function validateConfirmPassword(_rule, value, callback) {
  if (!value) {
    callback(new Error('请再次输入密码'))
    return
  }

  if (value !== form.password) {
    callback(new Error('两次输入的密码不一致'))
    return
  }

  callback()
}

function validateAgreement(_rule, value, callback) {
  if (!value) {
    callback(new Error('请先阅读并同意服务协议'))
    return
  }

  callback()
}

const rules = {
  username: [{ required: true, message: '请输入用户名', trigger: 'blur' }],
  email: [
    { required: true, message: '请输入邮箱', trigger: 'blur' },
    { type: 'email', message: '请输入正确的邮箱地址', trigger: 'blur' },
  ],
  password: [
    { required: true, message: '请输入密码', trigger: 'blur' },
    { min: 6, message: '密码至少 6 位', trigger: 'blur' },
  ],
  confirmPassword: [{ validator: validateConfirmPassword, trigger: 'blur' }],
  captcha: [{ required: true, message: '请输入验证码', trigger: 'blur' }],
  agreement: [{ validator: validateAgreement, trigger: 'change' }],
}

function refreshCaptcha() {
  captchaText.value = generateCaptcha()
  form.captcha = ''
}

function showAgreement() {
  ElMessage.info('当前为演示注册流程，实际项目可接入服务协议弹窗')
}

async function handleRegister() {
  if (loading.value) {
    return
  }

  errorMessage.value = ''

  try {
    await registerFormRef.value.validate()
  } catch {
    return
  }

  const validation = validateRegisterPayload(form, captchaText.value)
  if (!validation.valid) {
    errorMessage.value = validation.message
    if (validation.message === '验证码错误') {
      refreshCaptcha()
    }
    return
  }

  loading.value = true

  try {
    const result = await mockRegister(form)
    authStore.setLogin(result)
    ElMessage.success('注册成功，正在进入管理后台')
    router.replace('/dashboard')
  } catch (error) {
    errorMessage.value = error.message || '注册失败，请稍后重试'
    refreshCaptcha()
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  refreshCaptcha()
})
</script>

<style scoped>
.register-page {
  position: relative;
  min-height: 100dvh;
  overflow: hidden;
  background:
    radial-gradient(circle at 20% 18%, rgba(34, 211, 238, 0.24), transparent 34%),
    radial-gradient(circle at 82% 18%, rgba(124, 58, 237, 0.3), transparent 32%),
    linear-gradient(135deg, #020617 0%, #07111f 46%, #0a1021 100%);
  color: #e5f6ff;
}

.register-bg {
  position: absolute;
  width: 38vw;
  height: 38vw;
  min-width: 320px;
  min-height: 320px;
  border-radius: 999px;
  filter: blur(26px);
  opacity: 0.52;
  pointer-events: none;
}

.register-bg--cyan {
  left: -13%;
  bottom: 4%;
  background: radial-gradient(circle, rgba(34, 211, 238, 0.42), transparent 66%);
  animation: floatGlow 8s ease-in-out infinite;
}

.register-bg--violet {
  right: -11%;
  top: -10%;
  background: radial-gradient(circle, rgba(139, 92, 246, 0.5), transparent 66%);
  animation: floatGlow 10s ease-in-out infinite reverse;
}

.register-grid {
  position: absolute;
  inset: 0;
  opacity: 0.32;
  background-image:
    linear-gradient(rgba(96, 165, 250, 0.14) 1px, transparent 1px),
    linear-gradient(90deg, rgba(96, 165, 250, 0.14) 1px, transparent 1px);
  background-size: 48px 48px;
  mask-image: radial-gradient(circle at center, #000 0%, transparent 78%);
}

.register-particles {
  position: absolute;
  inset: 0;
  pointer-events: none;
}

.register-particles span {
  position: absolute;
  width: 3px;
  height: 3px;
  border-radius: 999px;
  background: #67e8f9;
  box-shadow: 0 0 18px rgba(103, 232, 249, 0.9);
  animation: particleDrift 7s linear infinite;
}

.register-particles span:nth-child(1) { left: 8%; top: 18%; animation-delay: -1s; }
.register-particles span:nth-child(2) { left: 14%; top: 70%; animation-delay: -3s; }
.register-particles span:nth-child(3) { left: 24%; top: 34%; animation-delay: -5s; }
.register-particles span:nth-child(4) { left: 34%; top: 82%; animation-delay: -2s; }
.register-particles span:nth-child(5) { left: 42%; top: 24%; animation-delay: -6s; }
.register-particles span:nth-child(6) { left: 48%; top: 62%; animation-delay: -4s; }
.register-particles span:nth-child(7) { left: 58%; top: 14%; animation-delay: -2.6s; }
.register-particles span:nth-child(8) { left: 66%; top: 48%; animation-delay: -7s; }
.register-particles span:nth-child(9) { left: 78%; top: 29%; animation-delay: -1.7s; }
.register-particles span:nth-child(10) { left: 88%; top: 68%; animation-delay: -3.8s; }
.register-particles span:nth-child(11) { left: 12%; top: 52%; animation-delay: -4.6s; }
.register-particles span:nth-child(12) { left: 72%; top: 84%; animation-delay: -5.4s; }
.register-particles span:nth-child(13) { left: 92%; top: 18%; animation-delay: -2.2s; }
.register-particles span:nth-child(14) { left: 38%; top: 8%; animation-delay: -6.4s; }
.register-particles span:nth-child(15) { left: 54%; top: 76%; animation-delay: -0.8s; }
.register-particles span:nth-child(16) { left: 86%; top: 42%; animation-delay: -4.2s; }
.register-particles span:nth-child(17) { left: 6%; top: 88%; animation-delay: -3.4s; }
.register-particles span:nth-child(18) { left: 62%; top: 6%; animation-delay: -5.8s; }
.register-particles span:nth-child(19) { left: 30%; top: 12%; animation-delay: -2.9s; }
.register-particles span:nth-child(20) { left: 74%; top: 58%; animation-delay: -6.9s; }

.register-shell {
  position: relative;
  z-index: 1;
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(390px, 470px);
  gap: 40px;
  width: min(1180px, calc(100% - 48px));
  min-height: 100dvh;
  margin: 0 auto;
  align-items: center;
  padding: 48px 0;
}

.register-visual {
  position: relative;
  min-height: 660px;
  padding: 34px;
  border: 1px solid rgba(125, 211, 252, 0.2);
  border-radius: 28px;
  overflow: hidden;
  background:
    linear-gradient(135deg, rgba(15, 23, 42, 0.46), rgba(30, 41, 59, 0.12)),
    radial-gradient(circle at 35% 30%, rgba(124, 58, 237, 0.18), transparent 38%);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08);
}

.register-visual::before,
.register-visual::after {
  content: '';
  position: absolute;
  pointer-events: none;
}

.register-visual::before {
  left: -20%;
  top: 20%;
  width: 140%;
  height: 1px;
  background: linear-gradient(90deg, transparent, rgba(34, 211, 238, 0.42), transparent);
  transform: rotate(-18deg);
}

.register-visual::after {
  right: -12%;
  bottom: 12%;
  width: 56%;
  height: 56%;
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

.data-panel {
  position: relative;
  z-index: 1;
  width: min(480px, 86%);
  margin: 34px auto 26px;
  padding: 22px;
  border: 1px solid rgba(125, 211, 252, 0.22);
  border-radius: 24px;
  background:
    radial-gradient(circle at 50% 45%, rgba(34, 211, 238, 0.18), transparent 40%),
    rgba(2, 6, 23, 0.32);
  backdrop-filter: blur(16px);
}

.data-panel__header {
  display: flex;
  gap: 8px;
  margin-bottom: 18px;
}

.data-panel__header span {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #22d3ee;
  box-shadow: 0 0 16px rgba(34, 211, 238, 0.7);
}

.identity-orbit {
  position: relative;
  width: min(340px, 86%);
  aspect-ratio: 1;
  margin: 0 auto;
}

.orbit,
.identity-core,
.agent-node {
  position: absolute;
  border-radius: 50%;
}

.orbit {
  inset: 0;
  border: 1px solid rgba(125, 211, 252, 0.3);
  animation: rotateRing 18s linear infinite;
}

.orbit--middle {
  inset: 17%;
  border-style: dashed;
  border-color: rgba(167, 139, 250, 0.42);
  animation-duration: 13s;
  animation-direction: reverse;
}

.identity-core {
  inset: 35%;
  display: grid;
  place-items: center;
  color: #ecfeff;
  font-size: 42px;
  background: linear-gradient(135deg, rgba(34, 211, 238, 0.94), rgba(124, 58, 237, 0.9));
  box-shadow: 0 0 48px rgba(34, 211, 238, 0.42);
}

.agent-node {
  width: 14px;
  height: 14px;
  background: #67e8f9;
  box-shadow: 0 0 18px rgba(103, 232, 249, 0.9);
}

.agent-node--one { left: 12%; top: 28%; }
.agent-node--two { right: 18%; top: 18%; background: #a78bfa; }
.agent-node--three { right: 24%; bottom: 12%; background: #60a5fa; }

.scan-lines {
  display: grid;
  gap: 10px;
  margin-top: 18px;
}

.scan-lines i {
  display: block;
  height: 7px;
  border-radius: 999px;
  background: linear-gradient(90deg, rgba(34, 211, 238, 0.72), rgba(124, 58, 237, 0.18), transparent);
}

.scan-lines i:nth-child(2) {
  width: 78%;
}

.scan-lines i:nth-child(3) {
  width: 58%;
}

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
  font-size: clamp(34px, 4vw, 56px);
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

.register-card {
  position: relative;
  overflow: hidden;
  padding: 34px;
  border: 1px solid rgba(147, 197, 253, 0.28);
  border-radius: 24px;
  background: linear-gradient(145deg, rgba(15, 23, 42, 0.74), rgba(15, 23, 42, 0.44));
  box-shadow:
    0 28px 90px rgba(2, 6, 23, 0.52),
    inset 0 1px 0 rgba(255, 255, 255, 0.1);
  backdrop-filter: blur(22px);
}

.register-card__glow {
  position: absolute;
  inset: -1px;
  pointer-events: none;
  background:
    linear-gradient(120deg, transparent 0 22%, rgba(34, 211, 238, 0.16) 36%, transparent 52%),
    radial-gradient(circle at 88% 2%, rgba(124, 58, 237, 0.34), transparent 34%);
}

.register-header {
  position: relative;
  display: flex;
  gap: 16px;
  align-items: center;
  margin-bottom: 22px;
}

.register-logo {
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

.register-header h2 {
  margin: 0;
  color: #f8fafc;
  font-size: 28px;
  line-height: 1.2;
}

.register-header p {
  margin: 6px 0 0;
  color: #91a4c4;
  font-size: 14px;
}

.register-alert {
  margin-bottom: 16px;
}

.register-form {
  position: relative;
}

.register-form :deep(.el-form-item) {
  margin-bottom: 17px;
}

.register-form :deep(.el-form-item__label) {
  color: #cbd5e1;
  font-weight: 600;
}

.register-form :deep(.el-input__wrapper) {
  min-height: 46px;
  border: 1px solid rgba(148, 163, 184, 0.18);
  border-radius: 14px;
  background: rgba(2, 6, 23, 0.32);
  box-shadow: none;
  transition: border-color 0.2s ease, box-shadow 0.2s ease, background 0.2s ease;
}

.register-form :deep(.el-input__wrapper.is-focus),
.register-form :deep(.el-input__wrapper:hover) {
  border-color: rgba(34, 211, 238, 0.72);
  background: rgba(8, 47, 73, 0.26);
  box-shadow:
    0 0 0 3px rgba(34, 211, 238, 0.12),
    0 0 22px rgba(34, 211, 238, 0.16);
}

.register-form :deep(.el-input__inner) {
  color: #f8fafc;
}

.register-form :deep(.el-input__inner::placeholder) {
  color: #64748b;
}

.register-form :deep(.el-input__prefix),
.register-form :deep(.el-input__suffix) {
  color: #67e8f9;
}

.captcha-row {
  display: grid;
  grid-template-columns: 1fr 128px;
  gap: 12px;
  width: 100%;
}

.captcha-box {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 46px;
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

.agreement-item {
  margin-bottom: 18px;
}

.agreement-item :deep(.el-form-item__content) {
  line-height: 1.5;
}

.agreement-item :deep(.el-checkbox__label) {
  color: #b6c6e3;
}

.agreement-item :deep(.el-checkbox__input.is-checked .el-checkbox__inner) {
  border-color: #22d3ee;
  background-color: #22d3ee;
}

.inline-link {
  border: 0;
  padding: 0;
  color: #67e8f9;
  background: transparent;
  cursor: pointer;
}

.register-button {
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

.register-button:hover,
.register-button:focus-visible {
  background-position: 100% 0;
  box-shadow:
    0 18px 42px rgba(34, 211, 238, 0.3),
    0 0 30px rgba(124, 58, 237, 0.28);
  transform: translateY(-1px);
}

.switch-tip {
  margin: 14px 0 0;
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
.switch-tip a:focus-visible,
.inline-link:hover,
.inline-link:focus-visible {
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
  .register-shell {
    grid-template-columns: 1fr;
    width: min(620px, calc(100% - 32px));
    gap: 24px;
  }

  .register-visual {
    min-height: auto;
  }
}

@media (max-width: 640px) {
  .register-shell {
    width: calc(100% - 28px);
    padding: 24px 0;
  }

  .register-visual {
    display: none;
  }

  .register-card {
    padding: 26px 18px;
    border-radius: 20px;
  }

  .register-header {
    align-items: flex-start;
  }

  .register-header h2 {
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
