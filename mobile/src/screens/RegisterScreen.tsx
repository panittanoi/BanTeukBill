import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { ApiError, register } from '@/api/auth';
import { AuthButton, AuthLink } from '@/components/auth/auth-button';
import { AuthField } from '@/components/auth/auth-field';
import { AuthLayout } from '@/components/auth/auth-layout';
import { RegisterErrors, validateRegister } from '@/lib/validation';

type Props = {
  onGoLogin: () => void;
};

export default function RegisterScreen({ onGoLogin }: Props) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<RegisterErrors>({});
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  async function handleRegister() {
    const found = validateRegister({ email, password, confirm });
    setErrors(found);
    setMessage('');
    if (Object.keys(found).length > 0) return;

    setLoading(true);
    try {
      // อีเมลเก็บเป็นตัวพิมพ์เล็กเสมอ ตรงกับที่เซิร์ฟเวอร์ Go ทำ
      await register(email.trim().toLowerCase(), password);
      setDone(true);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setErrors({ email: 'อีเมลนี้ถูกใช้สมัครแล้ว' });
      } else if (err instanceof ApiError && err.status === 400) {
        setMessage('ข้อมูลไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง');
      } else if (err instanceof ApiError) {
        setMessage(`เกิดข้อผิดพลาด (${err.status})`);
      } else {
        setMessage('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้');
      }
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <AuthLayout title="สมัครสมาชิกสำเร็จ" subtitle={`สร้างบัญชีสำหรับ ${email.trim().toLowerCase()} แล้ว`}>
        <AuthButton title="ไปหน้าเข้าสู่ระบบ" onPress={onGoLogin} />
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="สมัครสมาชิก" subtitle="BanTeukBill · บันทึกรายรับรายจ่ายจากสลิป">
      <AuthField
        label="อีเมล"
        placeholder="you@example.com"
        value={email}
        onChangeText={setEmail}
        error={errors.email}
        autoCapitalize="none"
        keyboardType="email-address"
        autoComplete="email"
      />
      <AuthField
        label="รหัสผ่าน"
        placeholder="อย่างน้อย 8 ตัวอักษร"
        value={password}
        onChangeText={setPassword}
        error={errors.password}
        secureTextEntry
        autoComplete="new-password"
      />
      <AuthField
        label="ยืนยันรหัสผ่าน"
        value={confirm}
        onChangeText={setConfirm}
        error={errors.confirm}
        secureTextEntry
        autoComplete="new-password"
      />
      <AuthButton
        title="สมัครสมาชิก"
        loadingTitle="กำลังสมัคร..."
        loading={loading}
        onPress={handleRegister}
      />
      {message ? <Text style={styles.message}>{message}</Text> : null}
      <AuthLink title="มีบัญชีแล้ว? เข้าสู่ระบบ" onPress={onGoLogin} />
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  message: { textAlign: 'center', color: '#b3261e' },
});
