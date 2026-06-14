<template>
  <section class="user-module" aria-label="成员管理模块">
    <header class="module-toolbar">
      <div class="toolbar-title">
        <p>MEMBER ACCESS</p>
        <h2>成员列表</h2>
        <span>管理成员账号状态、系统角色与 PM 授权，点击成员行可查看并调整权限。</span>
      </div>

      <div class="toolbar-actions">
        <el-input
          v-model.trim="keyword"
          class="user-search"
          :prefix-icon="Search"
          clearable
          placeholder="搜索用户、账号或邮箱"
        />
        <el-radio-group v-model="statusFilter" class="status-filter">
          <el-radio-button
            v-for="item in statusOptions"
            :key="item.value"
            :label="item.value"
            :value="item.value"
          >
            {{ item.label }}
          </el-radio-button>
        </el-radio-group>
        <el-button class="refresh-button" :icon="Refresh" :loading="loading" @click="loadMembers">
          刷新
        </el-button>
      </div>
    </header>

    <div class="user-table-wrap" v-loading="loading">
      <table class="user-table">
        <thead>
          <tr>
            <th>用户</th>
            <th>登录账号</th>
            <th>邮箱</th>
            <th>状态</th>
            <th>角色</th>
            <th>最近更新</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="user in filteredUsers"
            :key="user.id"
            class="user-row"
            :class="{ 'is-active': selectedUserId === user.id }"
            @click="openDetail(user.id)"
          >
            <td>
              <div class="user-cell">
                <span class="user-avatar">{{ getInitial(user.name) }}</span>
                <strong>{{ user.name }}</strong>
              </div>
            </td>
            <td>{{ user.username }}</td>
            <td>{{ user.email || '未填写' }}</td>
            <td>
              <el-tag :type="statusTagType(user.status)" size="small" effect="light">
                {{ statusLabel(user.status) }}
              </el-tag>
            </td>
            <td>
              <div class="role-tags">
                <el-tag
                  v-for="role in user.roles"
                  :key="role"
                  size="small"
                  effect="plain"
                >
                  {{ roleName(role) }}
                </el-tag>
                <span v-if="user.roles.length === 0" class="empty-role">暂无角色</span>
              </div>
            </td>
            <td>{{ user.lastActive }}</td>
            <td>
              <el-button type="primary" link @click.stop="openDetail(user.id)">查看详情</el-button>
            </td>
          </tr>
        </tbody>
      </table>

      <el-empty
        v-if="!loading && filteredUsers.length === 0"
        description="没有匹配的成员"
        :image-size="96"
      />
    </div>

    <el-dialog
      v-model="detailDialogVisible"
      class="detail-dialog"
      width="860px"
      align-center
      destroy-on-close
      :close-on-click-modal="false"
    >
      <template #header>
        <div v-if="selectedUser" class="detail-dialog-header">
          <span class="detail-avatar">{{ getInitial(selectedUser.name) }}</span>
          <div class="detail-identity">
            <div class="detail-heading-line">
              <p>成员详情</p>
              <span class="detail-status-pill" :class="statusPillClass(selectedUser.status)">
                {{ statusLabel(selectedUser.status) }}
              </span>
            </div>
            <h3>{{ selectedUser.name }}</h3>
            <span class="detail-subtitle">{{ selectedUser.username }} · {{ selectedUser.email || '未填写邮箱' }}</span>
          </div>
        </div>
      </template>

      <template v-if="selectedUser">
        <div class="detail-dialog-body" v-loading="detailLoading">
          <div class="detail-main">
            <article class="detail-section">
              <div class="section-heading">
                <p>PROFILE</p>
                <h3>基础信息</h3>
              </div>

              <dl class="profile-list">
                <div>
                  <dt>登录账号</dt>
                  <dd>{{ selectedUser.username }}</dd>
                </div>
                <div>
                  <dt>邮箱</dt>
                  <dd>{{ selectedUser.email || '未填写' }}</dd>
                </div>
                <div>
                  <dt>最近更新</dt>
                  <dd>{{ selectedUser.lastActive }}</dd>
                </div>
                <div>
                  <dt>账号状态</dt>
                  <dd>
                    <el-tag :type="statusTagType(selectedUser.status)" effect="light">
                      {{ statusLabel(selectedUser.status) }}
                    </el-tag>
                  </dd>
                </div>
              </dl>
            </article>

            <article class="detail-section">
              <div class="section-heading">
                <p>ROLE ASSIGNMENT</p>
                <h3>角色分配</h3>
              </div>

              <el-checkbox-group v-model="draftRoles" class="role-grid" :disabled="saving || rolesLoading">
                <el-checkbox
                  v-for="role in roleOptions"
                  :key="role.code"
                  :label="role.code"
                  :value="role.code"
                  class="role-option"
                >
                  <span class="role-name">{{ role.name }}</span>
                  <span class="role-desc">{{ role.description }}</span>
                </el-checkbox>
              </el-checkbox-group>
            </article>

            <article class="detail-section">
              <div class="section-heading">
                <p>ACCOUNT STATE</p>
                <h3>账号启停</h3>
              </div>

              <div class="account-state-box">
                <div>
                  <strong>账号是否启用</strong>
                  <span>
                    {{
                      selectedUser.status === 'PENDING'
                        ? '待审核账号暂不支持直接启停，请先通过审核流程处理。'
                        : '启用后成员可以登录并使用已授权功能。'
                    }}
                  </span>
                </div>
                <el-switch
                  v-model="draftEnabled"
                  :disabled="selectedUser.status === 'PENDING' || saving"
                  active-text="启用"
                  inactive-text="停用"
                />
              </div>
            </article>
          </div>

          <aside class="detail-side">
            <article class="detail-section">
              <div class="section-heading">
                <p>PM AUTHORIZATION</p>
                <h3>PM Token 授权</h3>
              </div>

              <el-alert
                class="pm-alert"
                :title="
                  authStore.pmTokenBound
                    ? '当前登录账号已绑定 PM 授权，可以继续发起项目查询。'
                    : 'PM Token 只绑定当前登录账号，不会写入正在查看的成员账号。'
                "
                :type="authStore.pmTokenBound ? 'success' : 'warning'"
                show-icon
                :closable="false"
              />

              <div class="binding-target">
                <span>授权对象</span>
                <strong>{{ currentUserName }} · {{ currentUserAccount }}</strong>
              </div>

              <el-form class="pm-form" label-position="top" @submit.prevent>
                <el-form-item label="PM Bearer Token">
                  <el-input
                    v-model.trim="pmToken"
                    type="password"
                    show-password
                    placeholder="粘贴 PM 系统 Bearer token"
                    autocomplete="off"
                  >
                    <template #prefix>
                      <el-icon><Key /></el-icon>
                    </template>
                  </el-input>
                </el-form-item>
                <el-button
                  type="primary"
                  :loading="binding"
                  :disabled="binding"
                  @click="handleBindPmToken"
                >
                  绑定 PM 授权
                </el-button>
              </el-form>
            </article>
          </aside>
        </div>

        <el-alert
          class="change-alert"
          :title="hasChanges ? '存在未保存变更，请保存后生效。' : '当前配置已和后端数据保持一致。'"
          :type="hasChanges ? 'warning' : 'success'"
          show-icon
          :closable="false"
        />
      </template>

      <template #footer>
        <div v-if="selectedUser" class="detail-actions">
          <el-button :disabled="saving" @click="resetDraft">重置</el-button>
          <el-button
            type="primary"
            :loading="saving"
            :disabled="!hasChanges || saving"
            @click="saveUserConfig"
          >
            保存成员配置
          </el-button>
        </div>
      </template>
    </el-dialog>
  </section>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { Key, Refresh, Search } from '@element-plus/icons-vue'

import { getMember, listMemberRoles, listMembers, saveMemberConfig as saveMemberConfigApi } from '@/api/members'
import { useAuthStore } from '@/stores/auth'

const authStore = useAuthStore()

const currentUserName = computed(
  () => authStore.userInfo?.name || authStore.userInfo?.username || '当前用户',
)
const currentUserAccount = computed(() => authStore.userInfo?.username || '-')

const pmToken = ref('')
const binding = ref(false)
const loading = ref(false)
const detailLoading = ref(false)
const rolesLoading = ref(false)
const saving = ref(false)
const detailDialogVisible = ref(false)

const statusOptions = [
  { label: '全部', value: 'ALL' },
  { label: '启用', value: 'ACTIVE' },
  { label: '停用', value: 'DISABLED' },
  { label: '待审核', value: 'PENDING' },
]

const roleOptions = ref([])
const users = ref([])
const keyword = ref('')
const statusFilter = ref('ALL')
const selectedUserId = ref(null)
const draftRoles = ref([])
const draftEnabled = ref(false)
let searchTimer = null

// 成员列表由后端根据关键字和状态过滤，这里保留 computed 是为了模板语义更清楚。
const filteredUsers = computed(() => users.value)

const selectedUser = computed(() => {
  return users.value.find((user) => user.id === selectedUserId.value) || null
})

const hasRoleChanges = computed(() => {
  if (!selectedUser.value) {
    return false
  }
  return normalizeRoles(draftRoles.value) !== normalizeRoles(selectedUser.value.roles)
})

const hasStatusChanges = computed(() => {
  if (!selectedUser.value || selectedUser.value.status === 'PENDING') {
    return false
  }
  return draftEnabled.value !== (selectedUser.value.status === 'ACTIVE')
})

const hasChanges = computed(() => hasRoleChanges.value || hasStatusChanges.value)

watch(
  selectedUser,
  () => {
    resetDraft()
  },
  { immediate: true },
)

watch([keyword, statusFilter], () => {
  // 输入搜索时做一个轻量防抖，避免每敲一个字都打后端接口。
  window.clearTimeout(searchTimer)
  searchTimer = window.setTimeout(() => {
    loadMembers()
  }, 250)
})

onMounted(() => {
  loadRoles()
  loadMembers()
})

onBeforeUnmount(() => {
  window.clearTimeout(searchTimer)
})

/**
 * 从后端加载成员列表。
 * 列表刷新后如果当前选中成员不存在，就自动选中第一条，避免详情弹窗挂在旧数据上。
 */
async function loadMembers() {
  loading.value = true
  try {
    const data = await listMembers({
      status: statusFilter.value,
      keyword: keyword.value,
    })
    users.value = data
    if (data.length === 0) {
      selectedUserId.value = null
      return
    }
    if (!data.some((user) => user.id === selectedUserId.value)) {
      selectedUserId.value = data[0].id
    }
  } catch (error) {
    ElMessage.error(error.message || '加载成员列表失败')
  } finally {
    loading.value = false
  }
}

/**
 * 从后端加载可分配角色。
 */
async function loadRoles() {
  rolesLoading.value = true
  try {
    roleOptions.value = await listMemberRoles()
  } catch (error) {
    ElMessage.error(error.message || '加载角色列表失败')
  } finally {
    rolesLoading.value = false
  }
}

/**
 * 打开成员详情时再拉一次详情，防止列表数据已经过期。
 */
async function openDetail(id) {
  selectedUserId.value = id
  detailDialogVisible.value = true
  await refreshMemberDetail(id)
}

/**
 * 刷新单个成员并合并回列表。
 */
async function refreshMemberDetail(id) {
  detailLoading.value = true
  try {
    const member = await getMember(id)
    upsertMember(member)
    selectedUserId.value = member.id
    resetDraft()
  } catch (error) {
    ElMessage.error(error.message || '加载成员详情失败')
  } finally {
    detailLoading.value = false
  }
}

/**
 * 保存当前成员的角色和状态。
 */
async function saveUserConfig() {
  if (!selectedUser.value) {
    return
  }

  saving.value = true
  try {
    const nextStatus =
      selectedUser.value.status === 'PENDING'
        ? selectedUser.value.status
        : draftEnabled.value
          ? 'ACTIVE'
          : 'DISABLED'
    const member = await saveMemberConfigApi(selectedUser.value.id, {
      status: nextStatus,
      roleCodes: [...draftRoles.value],
    })

    upsertMember(member)
    selectedUserId.value = member.id
    resetDraft()
    ElMessage.success(`已保存 ${member.name} 的成员配置`)
  } catch (error) {
    ElMessage.error(error.message || '保存成员配置失败')
  } finally {
    saving.value = false
  }
}

/**
 * 把详情返回的成员放回列表，列表不存在时插到顶部。
 */
function upsertMember(member) {
  const index = users.value.findIndex((user) => user.id === member.id)
  if (index >= 0) {
    users.value.splice(index, 1, member)
    return
  }
  users.value.unshift(member)
}

/**
 * 重置详情弹窗中的草稿数据。
 */
function resetDraft() {
  if (!selectedUser.value) {
    draftRoles.value = []
    draftEnabled.value = false
    return
  }
  draftRoles.value = [...selectedUser.value.roles]
  draftEnabled.value = selectedUser.value.status === 'ACTIVE'
}

async function handleBindPmToken() {
  if (!pmToken.value) {
    ElMessage.warning('请输入 PM Bearer token')
    return
  }

  binding.value = true
  try {
    await authStore.bindPmToken(pmToken.value)
    pmToken.value = ''
    ElMessage.success('PM 授权绑定成功')
  } catch (error) {
    ElMessage.error(error.message || 'PM 授权绑定失败')
  } finally {
    binding.value = false
  }
}

function normalizeRoles(roles) {
  return [...roles].sort().join('|')
}

function roleName(code) {
  return roleOptions.value.find((role) => role.code === code)?.name || code
}

function statusLabel(status) {
  const labels = {
    ACTIVE: '启用',
    DISABLED: '停用',
    PENDING: '待审核',
  }
  return labels[status] || status
}

function statusTagType(status) {
  const types = {
    ACTIVE: 'success',
    DISABLED: 'info',
    PENDING: 'warning',
  }
  return types[status] || 'info'
}

function statusPillClass(status) {
  return {
    ACTIVE: 'is-active',
    DISABLED: 'is-disabled',
    PENDING: 'is-pending',
  }[status] || 'is-disabled'
}

function getInitial(name) {
  return name?.slice(0, 1) || '用'
}
</script>

<style scoped>
.user-module {
  display: grid;
  gap: 14px;
}

.module-toolbar {
  display: grid;
  grid-template-columns: minmax(320px, 0.75fr) minmax(620px, 1.25fr);
  gap: 24px;
  align-items: end;
  padding: 18px 20px;
  border: 1px solid rgba(15, 23, 42, 0.08);
  border-radius: 8px;
  background:
    linear-gradient(135deg, rgba(240, 253, 250, 0.94), rgba(255, 255, 255, 0.96)),
    #fff;
  box-shadow: 0 12px 34px rgba(15, 23, 42, 0.06);
}

.toolbar-title p,
.toolbar-title h2,
.section-heading p,
.section-heading h3 {
  margin: 0;
}

.toolbar-title p,
.section-heading p {
  color: #0f766e;
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.toolbar-title h2,
.section-heading h3 {
  margin-top: 6px;
  font-size: 20px;
  line-height: 1.25;
}

.toolbar-title span {
  display: block;
  margin-top: 8px;
  color: #64748b;
  font-size: 13px;
}

.toolbar-actions {
  display: grid;
  grid-template-columns: minmax(240px, 1fr) 344px 88px;
  gap: 12px;
  align-items: center;
}

.user-search :deep(.el-input__wrapper),
.pm-form :deep(.el-input__wrapper) {
  min-height: 42px;
  border: 1px solid #dbe4ee;
  border-radius: 8px;
  background: #fff;
  box-shadow: none;
  transition: border-color 0.18s ease, box-shadow 0.18s ease;
}

.user-search :deep(.el-input__wrapper.is-focus),
.user-search :deep(.el-input__wrapper:hover),
.pm-form :deep(.el-input__wrapper.is-focus),
.pm-form :deep(.el-input__wrapper:hover) {
  border-color: #14b8a6;
  box-shadow: 0 0 0 3px rgba(20, 184, 166, 0.12);
}

.status-filter {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  width: 100%;
}

.status-filter :deep(.el-radio-button),
.status-filter :deep(.el-radio-button__inner) {
  min-width: 0;
}

.status-filter :deep(.el-radio-button__inner) {
  width: 100%;
  padding: 0 14px;
  border-color: #dbe4ee;
  color: #475569;
  background: #f8fafc;
  line-height: 40px;
}

.status-filter :deep(.el-radio-button__original-radio:checked + .el-radio-button__inner) {
  border-color: #0f766e;
  background: #0f766e;
  box-shadow: -1px 0 0 0 #0f766e;
}

.refresh-button {
  height: 42px;
  border-radius: 8px;
}

.user-table-wrap {
  min-height: 260px;
  overflow: hidden;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.96);
  box-shadow: 0 16px 46px rgba(15, 23, 42, 0.08);
}

.user-table {
  width: 100%;
  border-collapse: collapse;
}

.user-table th,
.user-table td {
  padding: 15px 16px;
  border-bottom: 1px solid #edf2f7;
  text-align: left;
  vertical-align: middle;
}

.user-table th {
  color: #64748b;
  background: #f8fafc;
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.user-row {
  cursor: pointer;
  transition: background 0.18s ease;
}

.user-row:hover,
.user-row.is-active {
  background: #f0fdfa;
}

.user-cell {
  display: flex;
  align-items: center;
  gap: 10px;
}

.user-avatar,
.detail-avatar {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  border-radius: 8px;
  color: #0f766e;
  background: #ccfbf1;
  font-weight: 800;
}

.user-avatar {
  width: 36px;
  height: 36px;
}

.role-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.empty-role {
  color: #94a3b8;
  font-size: 12px;
}

:global(.detail-dialog) {
  display: flex;
  max-height: min(760px, calc(100vh - 96px));
  flex-direction: column;
  border-radius: 8px;
  box-shadow: 0 26px 80px rgba(15, 23, 42, 0.22);
}

:global(.detail-dialog .el-dialog__header) {
  flex-shrink: 0;
  margin: 0;
  padding: 18px 20px;
  border-bottom: 1px solid #e2e8f0;
}

:global(.detail-dialog .el-dialog__body) {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 18px 20px;
  background: #f8fafc;
}

:global(.detail-dialog .el-dialog__footer) {
  flex-shrink: 0;
  padding: 14px 20px 16px;
  border-top: 1px solid #e2e8f0;
  background: #fff;
}

.detail-dialog-header {
  display: grid;
  grid-template-columns: 44px minmax(0, 1fr);
  gap: 12px;
  align-items: center;
  padding-right: 36px;
}

.detail-dialog-header p,
.detail-dialog-header h3 {
  margin: 0;
}

.detail-avatar {
  width: 42px;
  height: 42px;
  font-size: 16px;
}

.detail-identity {
  min-width: 0;
}

.detail-heading-line {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.detail-dialog-header p {
  color: #0f766e;
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.detail-dialog-header h3 {
  margin-top: 3px;
  color: #0f172a;
  font-size: 18px;
  line-height: 1.25;
}

.detail-subtitle {
  display: block;
  margin-top: 3px;
  overflow: hidden;
  color: #64748b;
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.detail-status-pill {
  display: inline-flex;
  height: 24px;
  align-items: center;
  flex-shrink: 0;
  padding: 0 10px;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 700;
  line-height: 1;
}

.detail-status-pill.is-active {
  border: 1px solid #b7eb8f;
  color: #389e0d;
  background: #f6ffed;
}

.detail-status-pill.is-disabled {
  border: 1px solid #d9d9d9;
  color: #64748b;
  background: #f8fafc;
}

.detail-status-pill.is-pending {
  border: 1px solid #ffd591;
  color: #d46b08;
  background: #fff7e6;
}

.detail-dialog-body {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 320px;
  gap: 14px;
}

.detail-main,
.detail-side {
  display: grid;
  gap: 14px;
  align-content: start;
}

.detail-section {
  padding: 15px;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  background: #fff;
}

.profile-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 18px;
  margin: 14px 0 0;
}

.profile-list div {
  display: grid;
  gap: 6px;
  padding: 10px 0 12px;
  border-bottom: 1px solid #edf2f7;
}

.profile-list div:last-child {
  border-bottom: 0;
}

.profile-list dt {
  color: #64748b;
  font-size: 13px;
}

.profile-list dd {
  min-width: 0;
  margin: 0;
  overflow: hidden;
  color: #0f172a;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.account-state-box {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  margin-top: 14px;
  padding: 13px 14px;
  border: 1px solid #dbe4ee;
  border-radius: 8px;
  background: #f8fafc;
}

.account-state-box strong,
.binding-target strong {
  display: block;
  color: #0f172a;
  font-size: 14px;
}

.account-state-box span,
.binding-target span {
  display: block;
  margin-top: 4px;
  color: #64748b;
  font-size: 12px;
}

.role-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  margin-top: 14px;
}

.role-option {
  width: 100%;
  height: auto;
  margin: 0;
  padding: 13px 14px;
  border: 1px solid #dbe4ee;
  border-radius: 8px;
  background: #fff;
  transition: border-color 0.18s ease, background 0.18s ease;
}

.role-option:hover,
.role-option.is-checked {
  border-color: #14b8a6;
  background: #f0fdfa;
}

.role-option :deep(.el-checkbox__label) {
  display: grid;
  gap: 4px;
  min-width: 0;
  padding-left: 10px;
  white-space: normal;
}

.role-option :deep(.el-checkbox__input.is-checked .el-checkbox__inner),
.role-option :deep(.el-checkbox__input.is-indeterminate .el-checkbox__inner) {
  border-color: #0f766e;
  background-color: #0f766e;
}

.role-name {
  color: #0f172a;
  font-weight: 800;
}

.role-desc {
  color: #64748b;
  font-size: 12px;
  line-height: 1.5;
}

.binding-target {
  margin-top: 14px;
  padding: 12px 14px;
  border: 1px solid #dbe4ee;
  border-radius: 8px;
  background: #f8fafc;
}

.pm-form {
  margin-top: 14px;
}

.pm-form :deep(.el-form-item) {
  margin-bottom: 12px;
}

.pm-form :deep(.el-form-item__label) {
  color: #334155;
  font-weight: 700;
}

.pm-form .el-button,
.detail-actions .el-button--primary {
  border: 0;
  border-radius: 8px;
  background: #0f766e;
  box-shadow: 0 12px 24px rgba(15, 118, 110, 0.18);
  font-weight: 800;
}

.pm-form .el-button:hover,
.pm-form .el-button:focus-visible,
.detail-actions .el-button--primary:hover,
.detail-actions .el-button--primary:focus-visible {
  background: #115e59;
}

.change-alert {
  margin-top: 14px;
}

.detail-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

.detail-actions .el-button:not(.el-button--primary) {
  border-radius: 8px;
}

@media (max-width: 1120px) {
  .module-toolbar,
  .toolbar-actions,
  .detail-dialog-body {
    grid-template-columns: 1fr;
  }

  .status-filter {
    max-width: 520px;
  }
}

@media (max-width: 760px) {
  .user-table-wrap {
    overflow-x: auto;
  }

  .user-table {
    min-width: 820px;
  }

  .profile-list,
  .role-grid {
    grid-template-columns: 1fr;
  }
}
</style>
