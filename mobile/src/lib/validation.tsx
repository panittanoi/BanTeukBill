// ตัวช่วยตรวจข้อมูลฝั่งแอป (เซิร์ฟเวอร์ Go ตรวจซ้ำอีกครั้งเสมอ)

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

// นับความยาวเป็นไบต์ UTF-8 เพราะ bcrypt จำกัดรหัสผ่านที่ 72 ไบต์ ไม่ใช่ 72 ตัวอักษร
export function byteLength(text: string): number {
  let bytes = 0;
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0;
    if (code < 0x80) bytes += 1;
    else if (code < 0x800) bytes += 2;
    else if (code < 0x10000) bytes += 3;
    else bytes += 4;
  }
  return bytes;
}

export type RegisterErrors = {
  email?: string;
  password?: string;
  confirm?: string;
};

export function validateRegister(input: {
  email: string;
  password: string;
  confirm: string;
}): RegisterErrors {
  const errors: RegisterErrors = {};

  if (!input.email.trim()) errors.email = 'กรุณากรอกอีเมล';
  else if (!isValidEmail(input.email)) errors.email = 'รูปแบบอีเมลไม่ถูกต้อง';

  const bytes = byteLength(input.password);
  if (bytes < 8) errors.password = 'รหัสผ่านต้องยาวอย่างน้อย 8 ตัวอักษร';
  else if (bytes > 72) errors.password = 'รหัสผ่านยาวเกินไป (ไม่เกิน 72 ไบต์)';

  if (input.confirm !== input.password) errors.confirm = 'รหัสผ่านทั้งสองช่องไม่ตรงกัน';

  return errors;
}
