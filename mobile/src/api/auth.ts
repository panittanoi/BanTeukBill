// ฟังก์ชันเรียก API ฝั่งผู้ใช้ แยกจากหน้าจอ ทุกหน้าเรียกใช้ร่วมกันได้
// EXPO_PUBLIC_API_URL ตั้งไว้ใน .env.local เช่น http://192.168.1.20:8080
const API_URL = process.env.EXPO_PUBLIC_API_URL;

export type AuthUser = {
  id: string;
  email: string;
  token?: string; // มีเมื่อเซิร์ฟเวอร์ Go ส่ง session token กลับมาตอนล็อกอิน
};

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    // เซิร์ฟเวอร์ Go ส่งข้อความ error เป็นข้อความธรรมดา
    const text = (await res.text()).trim();
    throw new ApiError(res.status, text || `HTTP ${res.status}`);
  }
  return (await res.json()) as T;
}

export function register(email: string, password: string) {
  return post<AuthUser>('/register', { email, password });
}

export function login(email: string, password: string) {
  return post<AuthUser>('/login', { email, password });
}
