import { fullUrl, getApiUrl } from './utils';

// Function-level reference
export async function fetchUsers() {
    const url = getApiUrl("/users");
    return fetch(url);
}

// Class-level reference
export class ApiClient {
    private baseUrl = fullUrl;

    async get(path: string) {
        return fetch(this.baseUrl + path);
    }
}
