<template>
  <main class="auth-page" aria-label="Agent 管理系统登录">
    <section class="auth-shell">
      <section class="auth-card">
        <!-- 登录页标题区：说明这是本地账号登录，不直接使用 PM token。 -->
        <div class="auth-heading">
          <p>欢迎回来</p>
          <h1>登录 Agent 管理系统</h1>
          <span>使用管理员开通的本地账号进入项目助手后台</span>
        </div>

        <!-- 后端业务失败或前端校验失败时统一显示这里。 -->
        <el-alert
          v-if="errorMessage"
          class="auth-alert"
          :title="errorMessage"
          type="error"
          show-icon
          :closable="false"
        />

        <!-- 初始管理员提示：方便本地首次启动后直接登录。 -->
        <div class="demo-strip">
          <div>
            <span>初始管理员</span>
            <strong>admin / admin123456</strong>
          </div>
          <button type="button" @click="fillAdminCredentials">填入</button>
        </div>

        <!-- 登录表单：验证码只做前端体验校验，账号密码由后端最终校验。 -->
        <el-form
          ref="loginFormRef"
          class="auth-form"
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
            <el-checkbox v-model="form.remember">记住账号</el-checkbox>
            <button class="text-button" type="button" @click="handleForgotPassword">忘记密码？</button>
          </div>

          <el-button
            class="auth-submit"
            type="primary"
            :loading="loading"
            :disabled="loading"
            @click="handleLogin"
          >
            {{ loading ? '正在校验访问权限...' : '登录系统' }}
          </el-button>

          <p class="switch-tip">还没有账号？<router-link to="/register">提交账号申请</router-link></p>
        </el-form>
      </section>
    </section>
  </main>
</template>

<script setup>
import { onMounted, reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { Key, Lock, Refresh, User } from '@element-plus/icons-vue'

import { login, validateLoginPayload } from '@/api/auth'
import { useAuthStore } from '@/stores/auth'
import { generateCaptcha } from '@/utils/captcha'

const REMEMBER_KEY = 'agent_login_remember'

// 路由对象用于登录成功后跳回原本要访问的页面。
const router = useRouter()
const route = useRoute()
// Pinia 认证状态，负责保存 token 和用户信息。
const authStore = useAuthStore()
const loginFormRef = ref()
// 前端生成的验证码文本。
const captchaText = ref('')
// 登录按钮 loading 状态，避免重复提交。
const loading = ref(false)
// 页面顶部错误提示。
const errorMessage = ref('')

// 登录表单状态。remember 只记住账号，不保存明文密码。
const form = reactive({
  username: '',
  password: '',
  captcha: '',
  remember: true,
})

// Element Plus 表单规则，负责基础必填提示。
const rules = {
  username: [{ required: true, message: '请输入用户名', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }],
  captcha: [{ required: true, message: '请输入验证码', trigger: 'blur' }],
}

// 刷新验证码，同时清空用户已输入的验证码。
function refreshCaptcha() {
  captchaText.value = generateCaptcha()
  form.captcha = ''
}

// 从 localStorage 恢复记住的账号。
function restoreRememberedLogin() {
  const remembered = JSON.parse(localStorage.getItem(REMEMBER_KEY) || 'null')
  if (!remembered) {
    return
  }
  form.username = remembered.username || ''
  form.remember = true
}

// 按“记住账号”开关保存或清理账号缓存。
function syncRememberedLogin() {
  if (!form.remember) {
    localStorage.removeItem(REMEMBER_KEY)
    return
  }
  localStorage.setItem(REMEMBER_KEY, JSON.stringify({ username: form.username }))
}

// 本地默认管理员快捷填入，密码来源于后端默认配置。
function fillAdminCredentials() {
  form.username = 'admin'
  form.password = 'admin123456'
}

// v1 不做找回密码流程，交给管理员重置。
function handleForgotPassword() {
  ElMessage.info('请联系系统管理员重置密码')
}

// 登录主流程：表单校验 -> 前端验证码校验 -> 后端登录 -> 保存登录态 -> 跳转。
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
    const result = await login(form)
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
  // 首次进入页面时恢复账号并生成验证码。
  restoreRememberedLogin()
  refreshCaptcha()
})
</script>

<style scoped>
/* 页面背景和居中布局。 */
.auth-page {
  position: relative;
  display: grid;
  min-height: 100dvh;
  place-items: center;
  overflow: hidden;
  padding: 24px;
  background:
    radial-gradient(circle at 50% 18%, rgba(20, 184, 166, 0.14), transparent 34%),
    linear-gradient(180deg, #f8fbfc 0%, #eef3f7 100%);
  color: #0f172a;
}

/* 背景网格纹理，只做视觉层，不影响交互。 */
.auth-page::before {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  background-image:
    linear-gradient(rgba(15, 23, 42, 0.04) 1px, transparent 1px),
    linear-gradient(90deg, rgba(15, 23, 42, 0.04) 1px, transparent 1px);
  background-size: 42px 42px;
  mask-image: linear-gradient(180deg, #000 0%, transparent 78%);
}

/* 登录卡片宽度限制，移动端自动缩到屏幕内。 */
.auth-shell {
  position: relative;
  z-index: 1;
  width: min(450px, 100%);
}

.auth-heading p,
.auth-heading h1,
.switch-tip {
  margin: 0;
}

.auth-card {
  padding: 30px 34px;
  border: 1px solid rgba(15, 23, 42, 0.08);
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.96);
  box-shadow: 0 24px 70px rgba(15, 23, 42, 0.12);
}

.auth-heading {
  margin-bottom: 18px;
  text-align: center;
}

.auth-heading p {
  color: #0f766e;
  font-size: 13px;
  font-weight: 800;
}

.auth-heading h1 {
  margin-top: 8px;
  color: #0f172a;
  font-size: 27px;
  line-height: 1.2;
}

.auth-heading span {
  display: block;
  margin-top: 9px;
  color: #64748b;
  font-size: 14px;
}

.auth-alert {
  margin-bottom: 16px;
}

.demo-strip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  margin-bottom: 18px;
  padding: 11px 12px;
  border: 1px solid #dbe4ee;
  border-radius: 8px;
  background: #f8fafc;
}

.demo-strip span {
  display: block;
  color: #64748b;
  font-size: 12px;
}

.demo-strip strong {
  display: block;
  margin-top: 3px;
  color: #0f172a;
  font-size: 13px;
}

.demo-strip button,
.text-button {
  border: 0;
  padding: 0;
  color: #0f766e;
  background: transparent;
  cursor: pointer;
  font-weight: 700;
}

.demo-strip button:hover,
.demo-strip button:focus-visible,
.text-button:hover,
.text-button:focus-visible,
.switch-tip a:hover,
.switch-tip a:focus-visible {
  color: #115e59;
  outline: none;
}

.auth-form :deep(.el-form-item) {
  margin-bottom: 12px;
}

.auth-form :deep(.el-form-item__label) {
  color: #334155;
  font-weight: 700;
}

.auth-form :deep(.el-input__wrapper) {
  min-height: 44px;
  border: 1px solid #dbe4ee;
  border-radius: 8px;
  background: #fff;
  box-shadow: none;
  transition: border-color 0.18s ease, box-shadow 0.18s ease;
}

.auth-form :deep(.el-input__wrapper.is-focus),
.auth-form :deep(.el-input__wrapper:hover) {
  border-color: #14b8a6;
  box-shadow: 0 0 0 3px rgba(20, 184, 166, 0.12);
}

.auth-form :deep(.el-input__prefix),
.auth-form :deep(.el-input__suffix) {
  color: #64748b;
}

/* 验证码输入框和验证码按钮并排布局。 */
.captcha-row {
  display: grid;
  grid-template-columns: 1fr 124px;
  gap: 10px;
  width: 100%;
}

.captcha-box {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 44px;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  color: #0f172a;
  background: #f8fafc;
  cursor: pointer;
  font-size: 16px;
  font-weight: 800;
  transition: border-color 0.18s ease, box-shadow 0.18s ease;
}

.captcha-box:hover,
.captcha-box:focus-visible {
  border-color: #14b8a6;
  box-shadow: 0 0 0 3px rgba(20, 184, 166, 0.12);
  outline: none;
}

.captcha-box span {
  font-family: 'SFMono-Regular', Consolas, 'Liberation Mono', monospace;
  letter-spacing: 0.08em;
}

.form-options {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin: 0 0 14px;
}

.form-options :deep(.el-checkbox__label) {
  color: #475569;
}

.form-options :deep(.el-checkbox__input.is-checked .el-checkbox__inner) {
  border-color: #0f766e;
  background-color: #0f766e;
}

.auth-submit {
  width: 100%;
  min-height: 46px;
  border: 0;
  border-radius: 8px;
  background: #0f766e;
  box-shadow: 0 12px 24px rgba(15, 118, 110, 0.2);
  font-size: 15px;
  font-weight: 800;
}

.auth-submit:hover,
.auth-submit:focus-visible {
  background: #115e59;
}

.switch-tip {
  margin-top: 12px;
  color: #64748b;
  font-size: 14px;
  text-align: center;
}

.switch-tip a {
  color: #0f766e;
  font-weight: 800;
  text-decoration: none;
}

/* 小屏幕下验证码按钮换到下一行，避免挤压输入框。 */
@media (max-width: 640px) {
  .auth-card {
    padding: 24px;
  }

  .captcha-row {
    grid-template-columns: 1fr;
  }
}
</style>
