import { useAuth } from '@/context/auth';

export const API_URL = 'http://192.168.1.46:8080'; // IP เครื่องคอม (ipconfig → IPv4)

export function useApi() {
  const { token, signOut } = useAuth();

  async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
    const res = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    });

    if (res.status === 401) {
      await signOut(); // token หมดอายุ → กลับไปหน้า login
      throw new Error('Session expired');
    }
    if (!res.ok) throw new Error(await res.text());
    if (res.status === 204) return undefined as T;
    return res.json();
  }

  return { apiFetch };
}