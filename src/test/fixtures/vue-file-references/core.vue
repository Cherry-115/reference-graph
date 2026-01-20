<script lang="ts">
// ES module exports must be in regular <script>, not <script setup>
export interface Config {
    debug: boolean;
    timeout: number;
}

export const VERSION = '1.0.0';

export function log(message: string): void {
    console.log(`[LOG] ${message}`);
}
</script>

<script setup lang="ts">
// Template-only bindings
const message = 'Hello from core';
</script>

<template>
    <div class="core">
        <p>{{ message }}</p>
    </div>
</template>

<style scoped>
.core {
    padding: 1rem;
}
</style>
