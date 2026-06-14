<template>
  <section class="kb-module" aria-label="RAG 知识库配置">
    <header class="module-toolbar">
      <div class="toolbar-title">
        <p>RAG KNOWLEDGE BASE</p>
        <h2>知识库配置</h2>
        <span>业务文档优先走 RAG 检索，项目、合同、回款等实时数据继续走 PM API 工具。</span>
      </div>

      <div class="toolbar-actions">
        <el-input
          v-model.trim="keyword"
          class="kb-search"
          :prefix-icon="Search"
          clearable
          placeholder="搜索文档标题、业务域、标签或 checksum"
        />
        <el-select v-model="statusFilter" class="status-select" placeholder="索引状态">
          <el-option
            v-for="item in statusOptions"
            :key="item.value"
            :label="item.label"
            :value="item.value"
          />
        </el-select>
        <el-switch
          v-model="showDeleted"
          class="deleted-switch"
          active-text="含删除"
          inactive-text="仅有效"
        />
      </div>
    </header>

    <section class="metric-grid" aria-label="知识库状态概览">
      <article v-for="metric in metrics" :key="metric.label" class="metric-card">
        <span>{{ metric.label }}</span>
        <strong>{{ metric.value }}</strong>
        <small>{{ metric.hint }}</small>
      </article>
    </section>

    <div class="kb-workspace">
      <section class="document-panel">
        <div class="panel-heading">
          <div>
            <p>DOCUMENTS</p>
            <h3>业务文档</h3>
          </div>
          <el-tag type="success" effect="light">Qdrant · {{ ragConfig.collection }}</el-tag>
        </div>

        <div class="document-table-wrap">
          <table class="document-table">
            <thead>
              <tr>
                <th>文档</th>
                <th>业务域</th>
                <th>状态</th>
                <th>切片</th>
                <th>可见范围</th>
                <th>更新时间</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="document in filteredDocuments"
                :key="document.id"
                class="document-row"
                :class="{ 'is-deleted': document.deleted }"
                @click="openDetail(document)"
              >
                <td>
                  <div class="document-title">
                    <span class="file-badge">{{ document.fileType }}</span>
                    <div>
                      <strong>{{ document.title }}</strong>
                      <small>{{ document.source }} · {{ document.version }} · {{ document.checksum }}</small>
                    </div>
                  </div>
                </td>
                <td>{{ document.domain }}</td>
                <td>
                  <div class="status-cell">
                    <el-tag :type="statusMeta(document.status).type" size="small" effect="light">
                      {{ statusMeta(document.status).label }}
                    </el-tag>
                    <el-progress
                      v-if="document.status === 'INDEXING'"
                      :percentage="document.progress"
                      :show-text="false"
                      :stroke-width="5"
                    />
                  </div>
                </td>
                <td>{{ document.chunkCount }} 段</td>
                <td>
                  <div class="acl-tags">
                    <el-tag
                      v-for="acl in document.acl.slice(0, 2)"
                      :key="`${document.id}-${acl.type}-${acl.value}`"
                      size="small"
                      effect="plain"
                    >
                      {{ aclLabel(acl) }}
                    </el-tag>
                    <span v-if="document.acl.length > 2">+{{ document.acl.length - 2 }}</span>
                  </div>
                </td>
                <td>{{ document.updatedAt }}</td>
                <td>
                  <div class="table-actions">
                    <el-button type="primary" link @click.stop="openDetail(document)">详情</el-button>
                    <el-button
                      type="primary"
                      link
                      :disabled="!canPublish(document)"
                      @click.stop="publishDocument(document)"
                    >
                      发布
                    </el-button>
                    <el-button
                      type="primary"
                      link
                      :disabled="!canReindex(document)"
                      @click.stop="reindexDocument(document)"
                    >
                      重建
                    </el-button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>

          <el-empty
            v-if="filteredDocuments.length === 0"
            description="没有匹配的知识文档"
            :image-size="96"
          />
        </div>
      </section>

      <aside class="side-stack">
        <article class="side-card">
          <div class="panel-heading compact">
            <div>
              <p>INGEST</p>
              <h3>文档入库</h3>
            </div>
            <el-tag :type="hasKbAdmin ? 'success' : 'warning'" effect="light">
              {{ hasKbAdmin ? 'KB_ADMIN' : '只读' }}
            </el-tag>
          </div>

          <el-alert
            v-if="!hasKbAdmin"
            class="permission-alert"
            title="当前账号缺少 KB_ADMIN，上传、发布、删除和重建索引会保持禁用。"
            type="warning"
            show-icon
            :closable="false"
          />

          <el-upload
            class="upload-box"
            drag
            action="#"
            :auto-upload="false"
            :show-file-list="false"
            :disabled="!hasKbAdmin"
            :on-change="handleUploadChange"
          >
            <el-icon class="upload-icon"><UploadFilled /></el-icon>
            <div class="upload-text">拖入 PDF、Word、Markdown、TXT、HTML</div>
            <template #tip>
              <span class="upload-tip">本地模拟上传，后续可接 POST /kb/documents。</span>
            </template>
          </el-upload>

          <el-form class="upload-form" label-position="top" @submit.prevent>
            <el-form-item label="标题">
              <el-input v-model.trim="uploadForm.title" placeholder="不填则使用文件名" />
            </el-form-item>
            <div class="form-grid">
              <el-form-item label="业务域">
                <el-select v-model="uploadForm.domain">
                  <el-option label="制度流程" value="制度流程" />
                  <el-option label="项目管理" value="项目管理" />
                  <el-option label="合同回款" value="合同回款" />
                  <el-option label="操作手册" value="操作手册" />
                </el-select>
              </el-form-item>
              <el-form-item label="来源">
                <el-input v-model.trim="uploadForm.source" placeholder="制度库/运营手册" />
              </el-form-item>
            </div>
            <el-form-item label="标签">
              <el-input v-model.trim="uploadForm.tags" placeholder="流程,审批,模板" />
            </el-form-item>
            <el-form-item label="可见范围">
              <el-select v-model="uploadForm.acl" multiple collapse-tags collapse-tags-tooltip>
                <el-option
                  v-for="subject in aclOptions"
                  :key="subject.value"
                  :label="subject.label"
                  :value="subject.value"
                />
              </el-select>
            </el-form-item>
            <el-button
              class="primary-action"
              type="primary"
              :disabled="!hasKbAdmin"
              @click="createSampleDocument"
            >
              生成示例文档
            </el-button>
          </el-form>
        </article>

        <article class="side-card">
          <div class="panel-heading compact">
            <div>
              <p>RETRIEVAL</p>
              <h3>检索参数</h3>
            </div>
            <el-switch v-model="ragConfig.enabled" active-text="启用" inactive-text="停用" />
          </div>

          <el-form class="config-form" label-position="top" @submit.prevent>
            <div class="form-grid">
              <el-form-item label="向量库">
                <el-select v-model="ragConfig.provider">
                  <el-option label="Qdrant" value="qdrant" />
                  <el-option label="Milvus" value="milvus" />
                </el-select>
              </el-form-item>
              <el-form-item label="collection">
                <el-input v-model.trim="ragConfig.collection" />
              </el-form-item>
            </div>
            <el-form-item label="embedding 模型">
              <el-input v-model.trim="ragConfig.embeddingModel" />
            </el-form-item>
            <div class="form-grid">
              <el-form-item label="top-k">
                <el-input-number v-model="ragConfig.topK" :min="1" :max="20" />
              </el-form-item>
              <el-form-item label="min-score">
                <el-input-number v-model="ragConfig.minScore" :min="0" :max="1" :step="0.05" />
              </el-form-item>
            </div>
            <div class="form-grid">
              <el-form-item label="chunk 字数">
                <el-input-number v-model="ragConfig.chunkMaxChars" :min="300" :max="4000" :step="100" />
              </el-form-item>
              <el-form-item label="overlap 字数">
                <el-input-number v-model="ragConfig.chunkOverlapChars" :min="0" :max="800" :step="20" />
              </el-form-item>
            </div>
            <el-form-item label="文件存储根目录">
              <el-input v-model.trim="ragConfig.storageRoot" />
            </el-form-item>
            <div class="config-actions">
              <el-button @click="resetConfig">重置</el-button>
              <el-button class="primary-action" type="primary" @click="saveConfig">保存参数</el-button>
            </div>
          </el-form>
        </article>
      </aside>
    </div>

    <el-drawer
      v-model="detailVisible"
      class="kb-detail-drawer"
      size="520px"
      destroy-on-close
      :with-header="false"
    >
      <template v-if="selectedDocument">
        <header class="drawer-header">
          <p>DOCUMENT DETAIL</p>
          <h3>{{ selectedDocument.title }}</h3>
          <span>{{ selectedDocument.source }} · {{ selectedDocument.domain }}</span>
        </header>

        <section class="drawer-section">
          <div class="detail-stat-grid">
            <div>
              <span>状态</span>
              <strong>{{ statusMeta(selectedDocument.status).label }}</strong>
            </div>
            <div>
              <span>版本</span>
              <strong>{{ selectedDocument.version }}</strong>
            </div>
            <div>
              <span>切片</span>
              <strong>{{ selectedDocument.chunkCount }}</strong>
            </div>
            <div>
              <span>发布时间</span>
              <strong>{{ selectedDocument.publishedAt || '-' }}</strong>
            </div>
          </div>
        </section>

        <section class="drawer-section">
          <div class="drawer-heading">
            <p>ACL</p>
            <h4>可见范围</h4>
          </div>
          <div class="acl-list">
            <el-tag
              v-for="acl in selectedDocument.acl"
              :key="`${acl.type}-${acl.value}`"
              effect="plain"
            >
              {{ aclLabel(acl) }}
            </el-tag>
          </div>
        </section>

        <section class="drawer-section">
          <div class="drawer-heading">
            <p>INDEX JOB</p>
            <h4>最近任务</h4>
          </div>
          <div class="job-card">
            <strong>{{ selectedDocument.latestJob.step }}</strong>
            <span>{{ selectedDocument.vectorStatus }}</span>
            <el-progress
              :percentage="selectedDocument.progress"
              :status="selectedDocument.status === 'FAILED' ? 'exception' : undefined"
            />
            <small v-if="selectedDocument.latestJob.error">{{ selectedDocument.latestJob.error }}</small>
          </div>
        </section>

        <section class="drawer-section">
          <div class="drawer-heading">
            <p>TAGS</p>
            <h4>标签与引用</h4>
          </div>
          <div class="acl-list">
            <el-tag v-for="tag in selectedDocument.tags" :key="tag" type="success" effect="light">
              {{ tag }}
            </el-tag>
          </div>
          <p class="source-note">模型回答时会引用该文档标题和切片来源；未检索到依据时需要明确说明。</p>
        </section>

        <footer class="drawer-actions">
          <el-button @click="detailVisible = false">关闭</el-button>
          <el-button
            type="primary"
            :disabled="!canPublish(selectedDocument)"
            @click="publishDocument(selectedDocument)"
          >
            发布
          </el-button>
          <el-button
            type="primary"
            :disabled="!canReindex(selectedDocument)"
            @click="reindexDocument(selectedDocument)"
          >
            重建索引
          </el-button>
          <el-button
            type="danger"
            :disabled="!hasKbAdmin || selectedDocument.deleted"
            @click="softDeleteDocument(selectedDocument)"
          >
            删除
          </el-button>
        </footer>
      </template>
    </el-drawer>
  </section>
</template>

<script setup>
import { computed, onBeforeUnmount, reactive, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { Search, UploadFilled } from '@element-plus/icons-vue'

import { useAuthStore } from '@/stores/auth'

const authStore = useAuthStore()
const pendingTimers = new Set()

const statusOptions = [
  { label: '全部状态', value: 'ALL' },
  { label: '解析中', value: 'INDEXING' },
  { label: '待发布', value: 'INDEXED' },
  { label: '已发布', value: 'PUBLISHED' },
  { label: '失败', value: 'FAILED' },
  { label: '已删除', value: 'DELETED' },
]

const aclOptions = [
  { label: '角色 · ADMIN', value: 'ROLE:ADMIN' },
  { label: '角色 · PM', value: 'ROLE:PM' },
  { label: '角色 · AGENT_OPERATOR', value: 'ROLE:AGENT_OPERATOR' },
  { label: '权限 · KB_READ', value: 'PERMISSION:KB_READ' },
  { label: '权限 · KB_ADMIN', value: 'PERMISSION:KB_ADMIN' },
  { label: '权限 · AI_CHAT', value: 'PERMISSION:AI_CHAT' },
  { label: '用户 · admin', value: 'USER:admin' },
]

const defaultConfig = {
  enabled: true,
  provider: 'qdrant',
  collection: 'pm_business_kb',
  embeddingModel: 'text-embedding-v3',
  topK: 6,
  minScore: 0.72,
  chunkMaxChars: 1200,
  chunkOverlapChars: 180,
  storageRoot: '/data/project-agent/kb',
}

const ragConfig = reactive({ ...defaultConfig })
const uploadForm = reactive({
  title: '',
  domain: '制度流程',
  source: '业务制度库',
  tags: '流程,制度',
  acl: ['ROLE:PM', 'PERMISSION:KB_READ'],
})

const keyword = ref('')
const statusFilter = ref('ALL')
const showDeleted = ref(false)
const detailVisible = ref(false)
const selectedDocumentId = ref('kb-001')

const documents = ref([
  {
    id: 'kb-001',
    title: '项目立项与审批流程',
    domain: '制度流程',
    source: 'PM 制度库',
    fileType: 'PDF',
    status: 'PUBLISHED',
    version: 'v3',
    checksum: 'sha256:a8f1c4',
    chunkCount: 38,
    progress: 100,
    vectorStatus: '已同步 Qdrant',
    createdBy: '系统管理员',
    updatedAt: '今天 09:40',
    publishedAt: '今天 09:40',
    tags: ['流程', '审批', '项目'],
    acl: [
      { type: 'ROLE', value: 'PM' },
      { type: 'PERMISSION', value: 'KB_READ' },
    ],
    latestJob: { step: '发布完成', status: 'SUCCESS', error: '' },
    deleted: false,
  },
  {
    id: 'kb-002',
    title: '合同回款风险 FAQ',
    domain: '合同回款',
    source: '财务 FAQ',
    fileType: 'MD',
    status: 'INDEXED',
    version: 'v1',
    checksum: 'sha256:91bd22',
    chunkCount: 24,
    progress: 100,
    vectorStatus: '待管理员发布',
    createdBy: '林项目',
    updatedAt: '今天 11:12',
    publishedAt: '',
    tags: ['FAQ', '合同', '回款'],
    acl: [
      { type: 'ROLE', value: 'ADMIN' },
      { type: 'ROLE', value: 'PM' },
      { type: 'PERMISSION', value: 'KB_READ' },
    ],
    latestJob: { step: '向量化完成', status: 'SUCCESS', error: '' },
    deleted: false,
  },
  {
    id: 'kb-003',
    title: 'Agent 操作手册',
    domain: '操作手册',
    source: '运营手册',
    fileType: 'DOCX',
    status: 'INDEXING',
    version: 'v2',
    checksum: 'sha256:66ca10',
    chunkCount: 17,
    progress: 62,
    vectorStatus: '正在写入向量库',
    createdBy: '智能体运营',
    updatedAt: '刚刚',
    publishedAt: '',
    tags: ['操作', 'Agent', '手册'],
    acl: [
      { type: 'ROLE', value: 'AGENT_OPERATOR' },
      { type: 'PERMISSION', value: 'KB_READ' },
    ],
    latestJob: { step: '解析正文并切片', status: 'RUNNING', error: '' },
    deleted: false,
  },
  {
    id: 'kb-004',
    title: '历史模板归档',
    domain: '项目管理',
    source: '旧模板库',
    fileType: 'HTML',
    status: 'DELETED',
    version: 'v1',
    checksum: 'sha256:0ff312',
    chunkCount: 12,
    progress: 100,
    vectorStatus: '已从检索中过滤',
    createdBy: '系统管理员',
    updatedAt: '昨天 18:20',
    publishedAt: '昨天 16:02',
    tags: ['模板', '归档'],
    acl: [{ type: 'PERMISSION', value: 'KB_READ' }],
    latestJob: { step: '软删除完成', status: 'SUCCESS', error: '' },
    deleted: true,
  },
])

const hasKbAdmin = computed(() => {
  return authStore.hasPermission('KB_ADMIN') || authStore.roles.includes('ADMIN')
})

const filteredDocuments = computed(() => {
  const term = keyword.value.toLowerCase()
  return documents.value.filter((document) => {
    const searchable = [
      document.title,
      document.domain,
      document.source,
      document.checksum,
      ...document.tags,
    ].join(' ').toLowerCase()
    const matchesKeyword = !term || searchable.includes(term)
    const matchesStatus = statusFilter.value === 'ALL' || document.status === statusFilter.value
    const matchesDeleted = showDeleted.value || !document.deleted

    return matchesKeyword && matchesStatus && matchesDeleted
  })
})

const visibleDocuments = computed(() => documents.value.filter((document) => !document.deleted))

const selectedDocument = computed(() => {
  return documents.value.find((document) => document.id === selectedDocumentId.value) || null
})

const metrics = computed(() => {
  const published = visibleDocuments.value.filter((document) => document.status === 'PUBLISHED').length
  const indexing = visibleDocuments.value.filter((document) => document.status === 'INDEXING').length
  const indexed = visibleDocuments.value.filter((document) => document.status === 'INDEXED').length
  const chunks = visibleDocuments.value.reduce((sum, document) => sum + document.chunkCount, 0)

  return [
    { label: '可检索文档', value: published, hint: '已发布并进入召回范围' },
    { label: '索引任务', value: indexing, hint: '解析、切片或向量化中' },
    { label: '待发布', value: indexed, hint: '管理员确认后可检索' },
    { label: '知识切片', value: chunks, hint: 'MySQL metadata + vector_id' },
  ]
})

onBeforeUnmount(() => {
  pendingTimers.forEach((timer) => window.clearInterval(timer))
  pendingTimers.clear()
})

function statusMeta(status) {
  const meta = {
    INDEXING: { label: '解析中', type: 'warning' },
    INDEXED: { label: '待发布', type: 'primary' },
    PUBLISHED: { label: '已发布', type: 'success' },
    FAILED: { label: '失败', type: 'danger' },
    DELETED: { label: '已删除', type: 'info' },
  }
  return meta[status] || { label: status, type: 'info' }
}

function aclLabel(acl) {
  const typeMap = {
    ROLE: '角色',
    PERMISSION: '权限',
    USER: '用户',
  }
  return `${typeMap[acl.type] || acl.type} · ${acl.value}`
}

function openDetail(document) {
  selectedDocumentId.value = document.id
  detailVisible.value = true
}

function canPublish(document) {
  return hasKbAdmin.value && document.status === 'INDEXED' && !document.deleted
}

function canReindex(document) {
  return hasKbAdmin.value && !document.deleted && document.status !== 'INDEXING'
}

function publishDocument(document) {
  if (!canPublish(document)) {
    return
  }
  document.status = 'PUBLISHED'
  document.publishedAt = '刚刚'
  document.updatedAt = '刚刚'
  document.vectorStatus = '已同步 Qdrant'
  document.latestJob = { step: '发布完成', status: 'SUCCESS', error: '' }
  ElMessage.success(`已发布「${document.title}」`)
}

function reindexDocument(document) {
  if (!canReindex(document)) {
    return
  }
  startIndexing(document, 28)
  ElMessage.success(`已开始重建「${document.title}」索引`)
}

function softDeleteDocument(document) {
  if (!hasKbAdmin.value || document.deleted) {
    return
  }
  document.status = 'DELETED'
  document.deleted = true
  document.updatedAt = '刚刚'
  document.vectorStatus = '已从检索中过滤'
  document.latestJob = { step: '软删除完成', status: 'SUCCESS', error: '' }
  detailVisible.value = false
  ElMessage.success(`已软删除「${document.title}」`)
}

function handleUploadChange(uploadFile) {
  if (!hasKbAdmin.value) {
    return
  }
  createDocumentFromName(uploadFile.name || '新上传知识文档.pdf')
}

function createSampleDocument() {
  if (!hasKbAdmin.value) {
    return
  }
  createDocumentFromName(`${uploadForm.title || '业务知识模板'}.md`)
}

function createDocumentFromName(fileName) {
  const title = uploadForm.title || trimExtension(fileName)
  const document = {
    id: `kb-${Date.now()}`,
    title,
    domain: uploadForm.domain,
    source: uploadForm.source || '业务制度库',
    fileType: readExtension(fileName),
    status: 'INDEXING',
    version: 'v1',
    checksum: `sha256:${Math.random().toString(16).slice(2, 8)}`,
    chunkCount: 0,
    progress: 12,
    vectorStatus: '等待解析正文',
    createdBy: authStore.userInfo?.name || '当前用户',
    updatedAt: '刚刚',
    publishedAt: '',
    tags: uploadForm.tags.split(',').map((tag) => tag.trim()).filter(Boolean),
    acl: uploadForm.acl.map(parseAclSubject),
    latestJob: { step: '文件已保存，准备解析', status: 'RUNNING', error: '' },
    deleted: false,
  }

  documents.value.unshift(document)
  selectedDocumentId.value = document.id
  startIndexing(document, 18)
  ElMessage.success(`已创建「${title}」入库任务`)
}

function startIndexing(document, startProgress) {
  document.status = 'INDEXING'
  document.progress = startProgress
  document.updatedAt = '刚刚'
  document.vectorStatus = '正在写入向量库'
  document.latestJob = { step: '解析正文、切片并生成 embedding', status: 'RUNNING', error: '' }

  const timer = window.setInterval(() => {
    document.progress = Math.min(100, document.progress + 18)
    document.chunkCount = Math.max(document.chunkCount, Math.round(document.progress / 3))

    if (document.progress >= 100) {
      window.clearInterval(timer)
      pendingTimers.delete(timer)
      document.status = 'INDEXED'
      document.progress = 100
      document.vectorStatus = '待管理员发布'
      document.latestJob = { step: '向量化完成，等待发布', status: 'SUCCESS', error: '' }
      ElMessage.success(`「${document.title}」已完成索引`)
    }
  }, 650)

  pendingTimers.add(timer)
}

function parseAclSubject(value) {
  const [type, subject] = value.split(':')
  return { type, value: subject }
}

function trimExtension(fileName) {
  return fileName.replace(/\.[^.]+$/, '')
}

function readExtension(fileName) {
  const extension = fileName.split('.').pop() || 'TXT'
  return extension.toUpperCase()
}

function saveConfig() {
  ElMessage.success('RAG 检索参数已保存到前端模拟配置')
}

function resetConfig() {
  Object.assign(ragConfig, defaultConfig)
  ElMessage.success('已重置为推荐配置')
}
</script>

<style scoped>
.kb-module {
  display: grid;
  gap: 14px;
}

.module-toolbar {
  display: grid;
  grid-template-columns: minmax(360px, 0.8fr) minmax(620px, 1.2fr);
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
.panel-heading p,
.panel-heading h3,
.drawer-header p,
.drawer-header h3,
.drawer-heading p,
.drawer-heading h4 {
  margin: 0;
}

.toolbar-title p,
.panel-heading p,
.drawer-header p,
.drawer-heading p {
  color: #0f766e;
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.toolbar-title h2,
.panel-heading h3 {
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
  grid-template-columns: minmax(260px, 1fr) 170px auto;
  gap: 12px;
  align-items: center;
}

.kb-search :deep(.el-input__wrapper),
.status-select :deep(.el-select__wrapper),
.upload-form :deep(.el-input__wrapper),
.upload-form :deep(.el-select__wrapper),
.config-form :deep(.el-input__wrapper),
.config-form :deep(.el-select__wrapper),
.config-form :deep(.el-input-number) {
  min-height: 42px;
  border: 1px solid #dbe4ee;
  border-radius: 8px;
  background: #fff;
  box-shadow: none;
}

.metric-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}

.metric-card,
.document-panel,
.side-card {
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.96);
  box-shadow: 0 16px 46px rgba(15, 23, 42, 0.08);
}

.metric-card {
  display: grid;
  gap: 6px;
  padding: 15px 16px;
}

.metric-card span,
.metric-card small {
  color: #64748b;
  font-size: 12px;
}

.metric-card strong {
  color: #0f172a;
  font-size: 26px;
  line-height: 1.1;
}

.kb-workspace {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 360px;
  gap: 14px;
  align-items: start;
}

.document-panel,
.side-card {
  overflow: hidden;
}

.panel-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 15px 16px;
  border-bottom: 1px solid #edf2f7;
}

.panel-heading.compact {
  padding: 15px;
}

.document-table-wrap {
  overflow: auto;
}

.document-table {
  width: 100%;
  border-collapse: collapse;
}

.document-table th,
.document-table td {
  padding: 14px 16px;
  border-bottom: 1px solid #edf2f7;
  text-align: left;
  vertical-align: middle;
}

.document-table th {
  color: #64748b;
  background: #f8fafc;
  font-size: 12px;
  font-weight: 800;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.document-row {
  cursor: pointer;
  transition: background 0.18s ease;
}

.document-row:hover {
  background: #f0fdfa;
}

.document-row.is-deleted {
  color: #94a3b8;
  background: #f8fafc;
}

.document-title {
  display: grid;
  grid-template-columns: 44px minmax(0, 1fr);
  gap: 10px;
  align-items: center;
  min-width: 280px;
}

.file-badge {
  display: grid;
  width: 44px;
  height: 36px;
  place-items: center;
  border-radius: 8px;
  color: #0f766e;
  background: #ccfbf1;
  font-size: 12px;
  font-weight: 900;
}

.document-title strong,
.document-title small {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.document-title strong {
  color: #0f172a;
  font-size: 14px;
}

.document-title small {
  margin-top: 4px;
  color: #64748b;
  font-size: 12px;
}

.status-cell {
  display: grid;
  gap: 6px;
  min-width: 96px;
}

.status-cell :deep(.el-progress-bar__outer) {
  background: #dbe4ee;
}

.acl-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  align-items: center;
  min-width: 150px;
}

.acl-tags span {
  color: #94a3b8;
  font-size: 12px;
}

.table-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 2px;
  min-width: 130px;
}

.side-stack {
  display: grid;
  gap: 14px;
}

.side-card {
  padding-bottom: 15px;
}

.permission-alert {
  margin: 15px 15px 0;
}

.upload-box {
  margin: 15px;
}

.upload-box :deep(.el-upload-dragger) {
  padding: 18px 12px;
  border-color: #dbe4ee;
  border-radius: 8px;
  background: #f8fafc;
}

.upload-icon {
  color: #0f766e;
  font-size: 30px;
}

.upload-text {
  margin-top: 6px;
  color: #334155;
  font-weight: 700;
}

.upload-tip {
  display: block;
  margin-top: 7px;
  color: #94a3b8;
  font-size: 12px;
}

.upload-form,
.config-form {
  padding: 0 15px;
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.upload-form :deep(.el-form-item),
.config-form :deep(.el-form-item) {
  margin-bottom: 12px;
}

.upload-form :deep(.el-form-item__label),
.config-form :deep(.el-form-item__label) {
  color: #334155;
  font-weight: 700;
}

.primary-action,
.config-actions .el-button--primary,
.drawer-actions .el-button--primary {
  border: 0;
  border-radius: 8px;
  background: #0f766e;
  box-shadow: 0 12px 24px rgba(15, 118, 110, 0.18);
  font-weight: 800;
}

.primary-action:hover,
.primary-action:focus-visible,
.config-actions .el-button--primary:hover,
.config-actions .el-button--primary:focus-visible,
.drawer-actions .el-button--primary:hover,
.drawer-actions .el-button--primary:focus-visible {
  background: #115e59;
}

.config-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

:global(.kb-detail-drawer .el-drawer__body) {
  display: grid;
  gap: 14px;
  align-content: start;
  padding: 0;
  background: #f8fafc;
}

.drawer-header {
  padding: 20px 20px 18px;
  border-bottom: 1px solid #e2e8f0;
  background:
    linear-gradient(135deg, rgba(240, 253, 250, 0.94), rgba(255, 255, 255, 0.98)),
    #fff;
}

.drawer-header h3 {
  margin-top: 7px;
  color: #0f172a;
  font-size: 22px;
  line-height: 1.25;
}

.drawer-header span {
  display: block;
  margin-top: 7px;
  color: #64748b;
  font-size: 13px;
}

.drawer-section {
  margin: 0 16px;
  padding: 15px;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  background: #fff;
}

.detail-stat-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.detail-stat-grid div {
  display: grid;
  gap: 5px;
  padding: 12px;
  border-radius: 8px;
  background: #f8fafc;
}

.detail-stat-grid span,
.job-card span,
.job-card small,
.source-note {
  color: #64748b;
  font-size: 12px;
  line-height: 1.55;
}

.detail-stat-grid strong {
  color: #0f172a;
  font-size: 14px;
}

.drawer-heading h4 {
  margin-top: 5px;
  color: #0f172a;
  font-size: 16px;
}

.acl-list {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  margin-top: 12px;
}

.job-card {
  display: grid;
  gap: 8px;
  margin-top: 12px;
  padding: 13px;
  border-radius: 8px;
  background: #f8fafc;
}

.job-card strong {
  color: #0f172a;
}

.source-note {
  margin: 12px 0 0;
}

.drawer-actions {
  position: sticky;
  bottom: 0;
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 8px;
  padding: 14px 16px 16px;
  border-top: 1px solid #e2e8f0;
  background: #fff;
}
</style>
