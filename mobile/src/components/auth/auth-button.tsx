import { Pressable, StyleSheet, Text } from 'react-native';

type ButtonProps = {
  title: string;
  loadingTitle?: string;
  loading?: boolean;
  onPress: () => void;
};

// ปุ่มหลัก (สีน้ำเงิน) กดซ้ำไม่ได้ระหว่างโหลด
export function AuthButton({ title, loadingTitle, loading = false, onPress }: ButtonProps) {
  return (
    <Pressable
      style={[styles.button, loading && styles.disabled]}
      onPress={onPress}
      disabled={loading}>
      <Text style={styles.buttonText}>{loading && loadingTitle ? loadingTitle : title}</Text>
    </Pressable>
  );
}

type LinkProps = {
  title: string;
  onPress: () => void;
};

// ลิงก์ข้อความ ใช้สลับระหว่างหน้าล็อกอินกับหน้าสมัคร
export function AuthLink({ title, onPress }: LinkProps) {
  return (
    <Pressable onPress={onPress} style={styles.linkWrap}>
      <Text style={styles.link}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { backgroundColor: '#2563eb', borderRadius: 10, padding: 14, alignItems: 'center' },
  disabled: { opacity: 0.6 },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '600' },
  linkWrap: { alignItems: 'center', padding: 8 },
  link: { color: '#2563eb', fontSize: 15 },
});
