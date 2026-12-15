import { useState } from 'react';
import { StyleSheet, Text, View, ScrollView, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
//import { Ionicons } from '@expo/vector-icons';
import { accounts } from '@/data/bankAccouns';
import PeriodPicker from '@/components/dashboard/period-picker';
import DateRangePicker from '@/components/dashboard/date-range-picker';
import { transactions } from '@/data/transactions';

import { useAuth } from '@/context/auth';

// ค่าธรรมดา (ไม่ใช่ hook) อยู่นอกฟังก์ชันได้
const selectableDates = [...new Set(transactions.map(t => t.date))];

export default function DashboardScreen() {
  const { signOut } = useAuth();

  // hook ทุกตัวต้องอยู่ในฟังก์ชันนี้ และประกาศแต่ละตัวครั้งเดียว
  const [period, setPeriod] = useState('month');
  const [showRange, setShowRange] = useState(false);
  const [range, setRange] = useState<{ start: string; end: string } | null>(null);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: 'white' }}>
      <View style={styles.background}>

        {/*โปรไฟล์ผู้ใช้ */}
        <View style={styles.header}>
          <View style={styles.profile}></View>
            <View>
              <Text className='text-[15px]'>Hello,</Text>
              <Text className='text-[15px] font-bold text-lg'>Nichaphat (Nicha)</Text>
            </View>
        </View>

          {/* การ์ดยอดคงเหลือ */}
          <View style={styles.card}>
            <Text style={styles.text}>TOTAL BALANCE</Text>
            <Text className='text-[30px] font-bold text-white'>1,000.00 ฿</Text>
            <View className='h-px bg-white/25 my-4' />
            <View className='flex-row gap-12'>

            {/* income */}
            <View>
              <View className='flex-row items-center gap-2'>
                <View className='h-2 w-2 rounded-full bg-emerald-400' />
                <Text className='text-[13px] text-white/80'>Income</Text>
              </View>
              <Text className='text-[18px] font-bold text-white'>+24,000.00 ฿</Text>
            </View>

            {/* expenses */}
            <View>
              <View className='flex-row items-center gap-2'>
                <View className='h-2 w-2 rounded-full bg-orange-500' />
                <Text className='text-[13px] text-white/80'>Expenses</Text>
              </View>
              <Text className='text-[18px] font-bold text-white'>-6,469.00 ฿</Text>
            </View>
          </View>
          </View>

            {/* accounts */}
            <View className='flex-row justify-between'>
              <Text className='text-[14px] font-bold mt-6 mb-2'>My Accounts</Text>
              <Pressable onPress={() => console.log('View all')}>
                <Text className='text-[12px] font-bold text-[#0F766E] mt-6 mb-2'>View all</Text>
              </Pressable>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}  style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 16 }}>
              {accounts.map(a => (
                <View key={a.id} className='items-center gap-2'>
                  <View
                    className='h-[60px] w-[60px] items-center justify-center rounded-full'
                    style={{ backgroundColor: a.color }}
                  >
                    <Text className='font-bold text-white'>{a.mark}</Text>
                  </View>
                  <Text className='text-[12px] text-gray-500'>{a.name}</Text>
                </View>
              ))}
            </ScrollView>

            <View className='flex-row justify-between mt-6 mb-2'>
              <Text className='text-[14px] font-bold '>Recent Transactions</Text>
              <PeriodPicker
                value={period}
                onChange={setPeriod}
                onCustom={() => setShowRange(true)}
              />
            </View>

            {/* ปฏิทินเลือกช่วงวันที่ */}
            <DateRangePicker
              visible={showRange}
              onClose={() => setShowRange(false)}
              selectableDates={selectableDates}
              onApply={(start, end) => {
                setRange({ start, end });
                setPeriod('custom');
              }}
            />
      </View>

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  card: {
    backgroundColor: '#0F766E',
    borderWidth: 1,
    borderColor: '#e2e8e6',
    borderRadius: 16,
    padding: 16,
    marginTop: 10,
  },
  text: {
    fontWeight: 'bold',
    color: '#FFFFFF',
    fontSize: 12,
  },
  background: {
    flex: 1,
    backgroundColor: '#FAFAFA',
    padding: 16,
  },
  profile: {
    backgroundColor: '#10B981',
    borderRadius: 20,
    width: 40,
    height: 40,
  }
})