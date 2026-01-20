<template>
    <div class="page-view">
        <h1>Page View</h1>
        <ToggleButton
            :is-expanded="expanded"
            @click="toggleExpanded"
        />
    </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import ToggleButton from './ToggleButton.vue'

const expanded = ref(false)

const toggleExpanded = () => {
    expanded.value = !expanded.value
}
</script>

<style scoped>
.page-view {
    padding: 2rem;
}
</style>
