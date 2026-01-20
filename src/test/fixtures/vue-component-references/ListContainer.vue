<template>
    <div class="list-container">
        <h2>Item List</h2>
        <ul v-if="items.length > 0">
            <li v-for="item in displayedItems" :key="item.id">
                {{ item.title }}
            </li>
        </ul>
        <p v-else>No items found</p>
        <ToggleButton
            v-if="showToggleButton"
            :is-expanded="isExpanded"
            @click="handleToggle"
        />
    </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import ToggleButton from './ToggleButton.vue'

interface ListItem {
    id: number
    title: string
}

const props = defineProps<{
    items: ListItem[]
}>()

const DEFAULT_COUNT = 5
const isExpanded = ref(false)
const showCount = ref(DEFAULT_COUNT)

const displayedItems = computed(() => {
    return props.items.slice(0, showCount.value)
})

const showToggleButton = computed(() => {
    return props.items.length > DEFAULT_COUNT
})

const handleToggle = () => {
    if (isExpanded.value) {
        isExpanded.value = false
        showCount.value = DEFAULT_COUNT
    } else {
        showCount.value = props.items.length
        isExpanded.value = true
    }
}
</script>

<style scoped>
.list-container {
    padding: 1rem;
}
</style>
