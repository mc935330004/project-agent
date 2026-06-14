<template>
  <AppLayout v-model:active-module="activeModule">
    <component :is="activePanel" />
  </AppLayout>
</template>

<script setup>
import { computed, ref } from 'vue'

import AppLayout from '@/layouts/AppLayout.vue'
import AssistantModulePanel from '@/components/modules/AssistantModulePanel.vue'
import KnowledgeBaseModulePanel from '@/components/modules/KnowledgeBaseModulePanel.vue'
import UserModulePanel from '@/components/modules/UserModulePanel.vue'

const activeModule = ref('users')

const modulePanels = {
  users: UserModulePanel,
  assistant: AssistantModulePanel,
  rag: KnowledgeBaseModulePanel,
}

const activePanel = computed(() => modulePanels[activeModule.value] || UserModulePanel)
</script>
