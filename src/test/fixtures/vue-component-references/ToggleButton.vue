<template>
    <div class="toggle-button">
        <button @click="onClick">
            <span v-if="isExpanded">Close</span>
            <span v-else>Expand</span>
        </button>
    </div>
</template>

<script lang="ts">
import { defineComponent } from 'vue'

export default defineComponent({
    name: 'ToggleButton',
    props: {
        isExpanded: {
            type: Boolean,
            required: true,
        },
    },
    setup(_props, { emit }) {
        const onClick = () => {
            emit('click')
        }
        return {
            onClick,
        }
    },
    emits: ['click'],
})
</script>

<style scoped>
.toggle-button {
    text-align: center;
}
</style>
