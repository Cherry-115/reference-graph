import { API_BASE_URL, TIMEOUT_MS } from './config';

// Top-level reference (outside any function)
export const fullUrl = API_BASE_URL + "/v1";

// Also a top-level reference
export const defaultOptions = {
    timeout: TIMEOUT_MS,
    retries: 3,
};

// Function-level reference (existing behavior)
export function getApiUrl(path: string): string {
    return API_BASE_URL + path;
}
