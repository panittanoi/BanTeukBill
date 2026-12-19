import { useCallback, useState } from 'react';
import { StyleSheet, Text, View, ScrollView, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { accounts } from '@/data/bankAccouns';
import PeriodPicker from '@/components/dashboard/period-picker';
import DateRangePicker from '@/components/dashboard/date-range-picker';
import TransactionList, { Transaction } from '@/components/dashboard/transaction-list';
import { useApi } from '@/lib/api';

const pad = (n: number) => String(n).padStart(2, '0');
const toKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function getRange(period: string, custom: { start: string; end: string } | null) {
  const now = new Date();
  const today = toKey(now);

  if (period === 'today') return { start: today, end: today };

  if (period === 'week') {
    const from = new Date(now);
    from.setDate(now.getDate() - 6);
    return { start: toKey(from), end: today };
  }

  if (period === 'custom' && custom) return custom;

  return {
    start: toKey(new Date(now.getFullYear(), now.getMonth(), 1)),
    end: toKey(new Date(now.getFullYear(), now.getMonth() + 1, 0)),
  };
}

type Summary = {
  income_satang: number;
  expense_satang: number;
  fee_satang: number;
  balance_satang: number;
};

const fmt = (satang: number) =>
  (satang / 100).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export default function DashboardScreen() {
  const { apiFetch } = useApi();

  const [period, setPeriod] = useState('month');
  const [showRange, setShowRange] = useState(false);
  const [range, setRange] = useState<{ start: string; end: string } | null>(null);
  const [items, setItems] = useState<Transaction[]>([]);
  const [summary, setSummary] = useState<Summary>({
    income_satang: 0,
    expense_satang: 0,
    fee_satang: 0,
    balance_satang: 0,
  });

  const { start, end } = getRange(period, range);

  // โหลดใหม่ทุกครั้งที่กลับมาหน้านี้ และเมื่อเปลี่ยนช่วงวันที่
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      const q = `from=${start}&to=${end}`;
      Promise.all([
        apiFetch<{ items: Transaction[] }>(`/transactions?${q}&limit=200`),
        apiFetch<Summary>(`/transactions/summary?${q}`),
      ])
        .then(([list, sum]) => {
          if (cancelled) return;
          setItems(list.items);
          setSummary(sum);
        })
        .catch(e => console.log('load error:', e.message));
      return () => {
        cancelled = true;
      };
    }, [start, end]),
  );

  // วันที่ที่มีรายการ (ในช่วงที่โหลดอยู่) ใช้ไฮไลต์ในปฏิทิน
  const selectableDates = [...new Set(items.map(t => toKey(new Date(t.transaction_at))))];

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: 'white' }}>
      <View style={styles.background}>

        {/* โปรไฟล์ผู้ใช้ */}
        <View style={styles.header}>
          <View style={styles.profile}></View>
          <View style={{ flex: 1 }}>
            <Text className='text-[15px]'>Hello,</Text>
            <Text className='text-[15px] font-bold text-lg'>Nichaphat (Nicha)</Text>
          </View>
          {/* กระดิ่ง */}
          <Pressable
            onPress={() => console.log('Notifications')}
            className='h-11 w-11 items-center justify-center rounded-xl border border-gray-200 bg-white'
          >
            <Ionicons name='notifications-outline' size={22} color='#111827' />
          </Pressable>
        </View>

        {/* การ์ดยอดคงเหลือ */}
        <View style={styles.card}>
          <Text style={styles.text}>TOTAL BALANCE</Text>
          <Text className='text-[30px] font-bold text-white'>{fmt(summary.balance_satang)} ฿</Text>
          <View className='h-px bg-white/25 my-4' />
          <View className='flex-row gap-12'>

            {/* income */}
            <View>
              <View className='flex-row items-center gap-2'>
                <View className='h-2 w-2 rounded-full bg-emerald-400' />
                <Text className='text-[13px] text-white/80'>Income</Text>
              </View>
              <Text className='text-[18px] font-bold text-white'>+{fmt(summary.income_satang)} ฿</Text>
            </View>

            {/* expenses */}
            <View>
              <View className='flex-row items-center gap-2'>
                <View className='h-2 w-2 rounded-full bg-orange-500' />
                <Text className='text-[13px] text-white/80'>Expenses</Text>
              </View>
              <Text className='text-[18px] font-bold text-white'>-{fmt(summary.expense_satang)} ฿</Text>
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

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ flexGrow: 0, flexShrink: 0 }}
          contentContainerStyle={{ gap: 16 }}
        >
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

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 100 }}
        >
          <TransactionList
            data={items}
            start={start}
            end={end}
            onReset={() => {
              setPeriod('month');
              setRange(null);
            }}
            onPressItem={t =>
              router.push({ pathname: '/add-transaction', params: { id: String(t.id) } })
            }
          />
        </ScrollView>

        {/* ปฏิทินเลือกช่วงวันที่ */}
        <DateRangePicker
          visible={showRange}
          onClose={() => setShowRange(false)}
          selectableDates={selectableDates}
          onApply={(s, e) => {
            setRange({ start: s, end: e });
            setPeriod('custom');
          }}
        />

        {/* ปุ่มเพิ่มรายการ */}
        <Pressable
          onPress={() => router.push('/add-transaction')}
          className='absolute bottom-10 right-10 h-14 w-14 items-center justify-center rounded-full bg-orange-500 shadow-lg'
          style={{ elevation: 6 }}
        >
          <Text className='text-[30px] leading-[34px] text-white'>+</Text>
        </Pressable>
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
  },
});