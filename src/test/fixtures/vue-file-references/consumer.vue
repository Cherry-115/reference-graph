<script lang="ts">
// ES module exports must be in regular <script>, not <script setup>
import { log, VERSION, type Config } from './core.vue';

const config: Config = {
    debug: true,
    timeout: 5000
};

export function run(): void {
    log(`Running version ${VERSION}`);
    if (config.debug) {
        log('Debug mode enabled');
    }
}
</script>

<script setup lang="ts">
// Template-only bindings (none in this component)
</script>

<template>
    <div class="consumer">
        <p>Consumer component</p>
    </div>
</template>

<style scoped>
.consumer {
    padding: 1rem;
}
</style>
