// ไฟล์เดียวที่เรียกหน้าล็อกอินและหน้าสมัครมาแสดง สลับกันด้วย state
// เนื้อหาของแต่ละหน้าอยู่ใน src/screens/
import { useState } from 'react';

import LoginScreen from '@/screens/LoginScreen';
import RegisterScreen from '@/screens/RegisterScreen';

export default function IndexScreen() {
  const [mode, setMode] = useState<'login' | 'register'>('login');

  if (mode === 'register') {
    return <RegisterScreen onGoLogin={() => setMode('login')} />;
  }
  return <LoginScreen onGoRegister={() => setMode('register')} />;
}
