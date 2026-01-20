import { log, VERSION, Config } from './core';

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
