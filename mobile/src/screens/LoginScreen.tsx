import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';

import { ApiError, login } from '@/api/auth';
import { AuthButton, AuthLink } from '@/components/auth/auth-button';
import { AuthField } from '@/components/auth/auth-field';
import { AuthLayout } from '@/components/auth/auth-layout';
import { useAuth } from '@/context/auth';

type Props = {
  onGoRegister: () => void;
};

export default function LoginScreen({ onGoRegister }: Props) {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleLogin() {
    if (!email.trim() || !password) {
      setMessage('กรุณากรอกอีเมลและรหัสผ่าน');
      return;
    }
    setLoading(true);
    setMessage('');
    try {
      const user = await login(email.trim().toLowerCase(), password);
      if (!user.token) {
        setMessage('เซิร์ฟเวอร์ไม่ได้ส่ง token กลับมา');
        return;
      }
      await signIn(user.token);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setMessage('อีเมลหรือรหัสผ่านไม่ถูกต้อง');
      } else if (err instanceof ApiError) {
        setMessage(`เกิดข้อผิดพลาด (${err.status})`);
      } else {
        setMessage('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้');
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthLayout title="BanTeukBill">
      <AuthField
        label="อีเมล"
        placeholder="อีเมล"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
        autoComplete="email"
      />
      <AuthField
        label="รหัสผ่าน"
        placeholder="รหัสผ่าน"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="current-password"
      />
      <AuthButton
        title="เข้าสู่ระบบ"
        loadingTitle="กำลังเข้าสู่ระบบ..."
        loading={loading}
        onPress={handleLogin}
      />
      {message ? <Text style={styles.message}>{message}</Text> : null}
      <AuthLink title="ยังไม่มีบัญชี? สมัครสมาชิก" onPress={onGoRegister} />
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  message: { textAlign: 'center' },
});
