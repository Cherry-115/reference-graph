export function log(message: string): void {
    console.log(`[LOG] ${message}`);
}

export const VERSION = '1.0.0';

export interface Config {
    debug: boolean;
    timeout: number;
}
