<template>
  <main class="auth-page" aria-label="Agent 管理系统账号申请">
    <section class="auth-shell">
      <section class="auth-card">
        <!-- 账号申请标题区：强调申请后需要管理员审核。 -->
        <div class="auth-heading">
          <span class="auth-logo">
            <el-icon><CircleCheck /></el-icon>
          </span>
          <p>申请访问身份</p>
          <h1>提交项目空间账号申请</h1>
          <span>账号提交后进入待审核状态，由管理员启用并分配角色</span>
        </div>

        <!-- 表单或后端返回的错误提示。 -->
        <el-alert
          v-if="errorMessage"
          class="auth-alert"
          :title="errorMessage"
          type="error"
          show-icon
          :closable="false"
        />

        <!-- 固定提示：注册不再自动登录，而是创建待审核账号。 -->
        <el-alert
          class="auth-alert"
          title="申请通过前不能登录系统，请联系管理员审核。"
          type="info"
          show-icon
          :closable="false"
        />

        <!-- 账号申请表单。提交成功后回到登录页等待管理员启用。 -->
        <el-form
          ref="registerFormRef"
          class="auth-form"
          :model="form"
          :rules="rules"
          label-position="top"
          size="large"
          @keyup.enter="handleRegister"
        >
          <div class="form-pair">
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
          </div>

          <div class="form-pair">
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
          </div>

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
            class="auth-submit"
            type="primary"
            :loading="loading"
            :disabled="loading"
            @click="handleRegister"
          >
            {{ loading ? '正在提交账号申请...' : '提交账号申请' }}
          </el-button>

          <p class="captcha-tip">验证码不区分大小写，点击验证码可刷新。</p>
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
import { CircleCheck, Key, Lock, Message, Refresh, User } from '@element-plus/icons-vue'

import { register, validateRegisterPayload } from '@/api/auth'
import { generateCaptcha } from '@/utils/captcha'

const router = useRouter()
const registerFormRef = ref()
// 前端生成的验证码文本。
const captchaText = ref('')
// 提交按钮 loading 状态。
const loading = ref(false)
// 顶部错误提示。
const errorMessage = ref('')

// 账号申请表单状态。
const form = reactive({
  username: '',
  email: '',
  password: '',
  confirmPassword: '',
  captcha: '',
  agreement: false,
})

// 确认密码必须和密码一致。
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

// 必须同意服务协议才能提交账号申请。
function validateAgreement(_rule, value, callback) {
  if (!value) {
    callback(new Error('请先阅读并同意服务协议'))
    return
  }

  callback()
}

// Element Plus 表单规则，后端仍会做最终校验。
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

// 刷新验证码，同时清空用户输入。
function refreshCaptcha() {
  captchaText.value = generateCaptcha()
  form.captcha = ''
}

// v1 只提示申请流程，后续可替换成真实协议弹窗。
function showAgreement() {
  ElMessage.info('当前为账号申请流程，管理员审核后才会启用账号。')
}

// 账号申请主流程：表单校验 -> 验证码校验 -> 后端创建 PENDING 用户 -> 返回登录页。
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
    await register(form)
    ElMessage.success('账号申请已提交，请等待管理员启用')
    router.replace('/login')
  } catch (error) {
    errorMessage.value = error.message || '账号申请失败，请稍后重试'
    refreshCaptcha()
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  // 页面加载时生成验证码。
  refreshCaptcha()
})
</script>

<style scoped>
/* 账号申请页整体背景。 */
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

/* 背景网格纹理。 */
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

.auth-shell {
  position: relative;
  z-index: 1;
  width: min(560px, 100%);
}

.auth-logo {
  display: grid;
  width: 44px;
  height: 44px;
  margin: 0 auto 14px;
  place-items: center;
  border-radius: 8px;
  color: #0f766e;
  background: #ccfbf1;
}

.auth-logo :deep(.el-icon) {
  font-size: 22px;
}

.auth-heading p,
.auth-heading h1,
.captcha-tip,
.switch-tip {
  margin: 0;
}

.auth-card {
  padding: 32px;
  border: 1px solid rgba(15, 23, 42, 0.08);
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.96);
  box-shadow: 0 24px 70px rgba(15, 23, 42, 0.12);
}

.auth-heading {
  margin-bottom: 20px;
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
  font-size: 28px;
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

.auth-form :deep(.el-form-item) {
  margin-bottom: 15px;
}

/* 两列表单布局，移动端会折叠为单列。 */
.form-pair {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 12px;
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

.agreement-item {
  margin-bottom: 18px;
}

.agreement-item :deep(.el-form-item__content) {
  line-height: 1.5;
}

.agreement-item :deep(.el-checkbox__label) {
  color: #475569;
}

.agreement-item :deep(.el-checkbox__input.is-checked .el-checkbox__inner) {
  border-color: #0f766e;
  background-color: #0f766e;
}

.inline-link {
  border: 0;
  padding: 0;
  color: #0f766e;
  background: transparent;
  cursor: pointer;
  font-weight: 700;
}

.inline-link:hover,
.inline-link:focus-visible,
.switch-tip a:hover,
.switch-tip a:focus-visible {
  color: #115e59;
  outline: none;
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

.captcha-tip {
  margin-top: 12px;
  color: #64748b;
  font-size: 12px;
  text-align: center;
}

.switch-tip {
  margin-top: 10px;
  color: #64748b;
  font-size: 14px;
  text-align: center;
}

.switch-tip a {
  color: #0f766e;
  font-weight: 800;
  text-decoration: none;
}

/* 移动端收窄卡片和表单列，避免内容溢出。 */
@media (max-width: 680px) {
  .auth-card {
    padding: 24px;
  }

  .form-pair,
  .captcha-row {
    grid-template-columns: 1fr;
  }
}
</style>
