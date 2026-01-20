import { log } from './core';
import { run } from './consumer';

export function main(): void {
    log('Starting application');
    run();
    log('Application finished');
}
