import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

// ตรงกับ JSON ที่ GET /transactions ส่งกลับ
export type Transaction = {
  id: number;
  type: 'income' | 'expense';
  amount_satang: number;
  transaction_at: string; // ISO เช่น '2026-12-19T13:24:00+07:00'
  note: string | null;
  category_name: string | null;
  category_icon: string | null;
};

const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const pad = (n: number) => String(n).padStart(2, '0');
const toKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

// วันที่ (เวลาเครื่อง) ของรายการ ใช้จัดกลุ่ม
const dateKeyOf = (t: Transaction) => toKey(new Date(t.transaction_at));
const timeOf = (t: Transaction) => {
  const d = new Date(t.transaction_at);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

function dayLabel(key: string) {
  const now = new Date();
  const yest = new Date(now);
  yest.setDate(now.getDate() - 1);

  const [, m, d] = key.split('-').map(Number);
  const text = `${MONTHS[m - 1]} ${d}`;

  if (key === toKey(now)) return `Today, ${text}`;
  if (key === toKey(yest)) return `Yesterday, ${text}`;
  return text;
}

// รับสตางค์ → แสดงเป็นบาท
function money(satang: number, type: 'income' | 'expense') {
  const abs = (satang / 100).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${type === 'income' ? '+' : '-'}${abs} ฿`;
}

type Props = {
  data: Transaction[];
  start: string;
  end: string;
  onReset: () => void;
  onPressItem: (t: Transaction) => void;
};

export default function TransactionList({ data, start, end, onReset, onPressItem }: Props) {
  // จัดกลุ่มตามวัน ใหม่ไปเก่า
  const groups = Object.entries(
    data.reduce<Record<string, Transaction[]>>((acc, t) => {
      (acc[dateKeyOf(t)] ||= []).push(t);
      return acc;
    }, {}),
  ).sort(([a], [b]) => (a < b ? 1 : -1));

  return (
    <View>
      {groups.length === 0 ? (
        <View className='items-center rounded-xl border border-gray-200 bg-white p-6'>
          <Text className='font-bold'>No transactions</Text>
          <Text className='mt-1 text-center text-[12px] text-gray-500'>
            {start === end
              ? `Nothing on ${dayLabel(start)}`
              : `Nothing between ${dayLabel(start)} and ${dayLabel(end)}`}
          </Text>
        </View>
      ) : (
        groups.map(([date, items]) => (
          <View key={date}>
            <Text className='mb-2 mt-1 text-[12px] font-bold text-gray-500'>
              {dayLabel(date)}
            </Text>

            {[...items]
              .sort((a, b) => b.transaction_at.localeCompare(a.transaction_at))
              .map(t => (
                <Pressable
                  key={t.id}
                  onPress={() => onPressItem(t)}
                  className='mb-2 flex-row items-center rounded-xl border border-gray-200 bg-white p-3 active:opacity-70'
                >
                  <View className='mr-3 h-10 w-10 items-center justify-center rounded-full bg-[#F0FDFA]'>
                    <Ionicons
                      name={(t.category_icon ?? 'ellipsis-horizontal') as any}
                      size={20}
                      color='#0F766E'
                    />
                  </View>

                  <View className='flex-1'>
                    <Text className='font-bold'>
                      {t.note ?? t.category_name ?? 'Transaction'}
                    </Text>
                    <Text className='text-[11px] text-gray-500'>
                      {t.note && t.category_name ? (
                        <Text className='font-bold text-[#0F766E]'>{t.category_name}</Text>
                      ) : null}
                      {t.note && t.category_name ? '  •  ' : ''}
                      {timeOf(t)}
                    </Text>
                  </View>

                  <Text
                    className={`font-bold ${t.type === 'income' ? 'text-emerald-500' : 'text-black'}`}
                  >
                    {money(t.amount_satang, t.type)}
                  </Text>
                </Pressable>
              ))}
          </View>
        ))
      )}

      <Pressable onPress={onReset} className='py-2'>
        <Text className='text-[12px] font-bold text-[#0F766E]'>Reset to this month</Text>
      </Pressable>
    </View>
  );
}