<script lang="ts">
// ES module exports must be in regular <script>, not <script setup>
import { log } from './core.vue';
import { run } from './consumer.vue';

export function main(): void {
    log('Starting application');
    run();
    log('Application finished');
}
</script>

<script setup lang="ts">
// Template-only bindings (none in this component)
</script>

<template>
    <div class="another-consumer">
        <p>Another consumer component</p>
    </div>
</template>

<style scoped>
.another-consumer {
    padding: 1rem;
}
</style>
