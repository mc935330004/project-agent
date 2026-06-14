import { request } from './http'

/**
 * 查询成员列表。
 * status 为 ALL 时不传给后端，避免后端把 ALL 当成真实用户状态过滤。
 */
export async function listMembers({ status = 'ALL', keyword = '' } = {}) {
  const query = buildMemberQuery(status, keyword)
  const data = await request(`/auth/admin/users${query}`)
  return Array.isArray(data) ? data.map(normalizeMember) : []
}

/**
 * 查询单个成员详情。
 * 详情弹窗打开时重新请求一次，保证角色和状态都是数据库最新值。
 */
export async function getMember(userId) {
  const data = await request(`/auth/admin/users/${userId}`)
  return normalizeMember(data)
}

/**
 * 保存成员配置。
 * 角色采用全量覆盖，状态和角色由后端放在同一个事务里提交。
 */
export async function saveMemberConfig(userId, payload) {
  const data = await request(`/auth/admin/users/${userId}/config`, {
    method: 'PUT',
    body: {
      status: payload?.status,
      roleCodes: payload?.roleCodes || [],
    },
  })
  return normalizeMember(data)
}

/**
 * 创建成员账号。
 * 目前页面暂未放创建按钮，先把接口能力补齐，后续加弹窗时可以直接复用。
 */
export async function createMember(payload) {
  const data = await request('/auth/admin/users', {
    method: 'POST',
    body: {
      username: payload?.username?.trim(),
      password: payload?.password,
      displayName: payload?.displayName?.trim(),
      email: payload?.email?.trim(),
      status: payload?.status,
      roleCodes: payload?.roleCodes || [],
    },
  })
  return normalizeMember(data)
}

/**
 * 单独启用成员。
 * 保留这个方法是为了兼容后续列表快捷启停，不影响当前统一保存逻辑。
 */
export async function enableMember(userId) {
  const data = await request(`/auth/admin/users/${userId}/enable`, { method: 'POST' })
  return normalizeMember(data)
}

/**
 * 单独禁用成员。
 */
export async function disableMember(userId) {
  const data = await request(`/auth/admin/users/${userId}/disable`, { method: 'POST' })
  return normalizeMember(data)
}

/**
 * 单独保存成员角色。
 */
export async function assignMemberRoles(userId, roleCodes) {
  const data = await request(`/auth/admin/users/${userId}/roles`, {
    method: 'PUT',
    body: { roleCodes: roleCodes || [] },
  })
  return normalizeMember(data)
}

/**
 * 查询可分配角色。
 */
export async function listMemberRoles() {
  const data = await request('/auth/admin/roles')
  return Array.isArray(data) ? data.map(normalizeRole) : []
}

/**
 * 把后端 UserView 转成成员管理组件使用的数据结构。
 */
export function normalizeMember(user = {}) {
  const id = user.userId ?? user.id
  const name = user.displayName || user.username || '未命名成员'
  const roles = Array.isArray(user.roles) ? user.roles : []
  const permissions = Array.isArray(user.permissions) ? user.permissions : []
  const activityTime = user.updatedAt || user.createdAt

  return {
    id,
    userId: id,
    username: user.username || '-',
    name,
    displayName: user.displayName || name,
    email: user.email || '',
    status: user.status || 'PENDING',
    roles,
    permissions,
    pmTokenBound: Boolean(user.pmTokenBound),
    createdAt: user.createdAt || '',
    updatedAt: user.updatedAt || '',
    lastActive: formatActivityTime(activityTime),
  }
}

/**
 * 把后端角色实体转成前端选项。
 */
export function normalizeRole(role = {}) {
  return {
    id: role.id,
    code: role.code,
    name: role.name || role.code,
    description: role.description || '暂无角色说明',
  }
}

/**
 * 构造成员列表查询参数。
 */
function buildMemberQuery(status, keyword) {
  const params = new URLSearchParams()
  if (status && status !== 'ALL') {
    params.set('status', status)
  }
  if (keyword?.trim()) {
    params.set('keyword', keyword.trim())
  }

  const query = params.toString()
  return query ? `?${query}` : ''
}

/**
 * 格式化成员最近更新时间。
 * 后端 LocalDateTime 没有时区信息，前端按浏览器本地时区展示即可。
 */
function formatActivityTime(value) {
  const date = parseDate(value)
  if (!date) {
    return '未登录'
  }

  const now = new Date()
  const today = startOfDay(now)
  const targetDay = startOfDay(date)
  const diffDays = Math.round((today.getTime() - targetDay.getTime()) / 86400000)
  const time = `${pad(date.getHours())}:${pad(date.getMinutes())}`

  if (diffDays === 0) {
    return `今天 ${time}`
  }
  if (diffDays === 1) {
    return `昨天 ${time}`
  }
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${time}`
}

/**
 * 兼容后端返回的 ISO 字符串、空格分隔时间或数组时间。
 */
function parseDate(value) {
  if (!value) {
    return null
  }
  if (Array.isArray(value)) {
    const [year, month, day, hour = 0, minute = 0, second = 0] = value
    return new Date(year, month - 1, day, hour, minute, second)
  }

  const normalizedValue = String(value).replace(' ', 'T')
  const date = new Date(normalizedValue)
  return Number.isNaN(date.getTime()) ? null : date
}

/**
 * 获取某一天的零点，方便判断今天/昨天。
 */
function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

/**
 * 两位数字补零。
 */
function pad(value) {
  return String(value).padStart(2, '0')
}
