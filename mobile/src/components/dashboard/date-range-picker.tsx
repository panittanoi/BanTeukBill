import { useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';

const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const pad = (n: number) => String(n).padStart(2, '0');
const toKey = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;

// ช่องของเดือนหนึ่ง: null = ช่องว่างก่อนวันที่ 1 (เริ่มสัปดาห์วันจันทร์)
function buildMonth(year: number, month: number): (number | null)[] {
  const offset = (new Date(year, month, 1).getDay() + 6) % 7;
  const days = new Date(year, month + 1, 0).getDate();
  return [
    ...Array(offset).fill(null),
    ...Array.from({ length: days }, (_, i) => i + 1),
  ];
}

// 'YYYY-MM-DD' -> 'Dec 15'
function label(key: string | null) {
  if (!key) return 'Select date';
  const [, m, d] = key.split('-').map(Number);
  return `${MONTHS[m - 1].slice(0, 3)} ${d}`;
}

type Props = {
  visible: boolean;
  onClose: () => void;
  onApply: (start: string, end: string) => void;
  selectableDates: string[]; // วันที่ที่มีธุรกรรม เลือกได้เฉพาะวันเหล่านี้
};

export default function DateRangePicker({ visible, onClose, onApply, selectableDates }: Props) {
  const [start, setStart] = useState<string | null>(null);
  const [end, setEnd] = useState<string | null>(null);

  // เริ่มที่เดือนของวันที่ล่าสุดที่มีธุรกรรม
  const [{ year, month }, setView] = useState(() => {
    const latest = [...selectableDates].sort().pop();
    const d = latest ? new Date(latest + 'T00:00:00') : new Date();
    return { year: d.getFullYear(), month: d.getMonth() };
  });

  const selectable = new Set(selectableDates);
  const cells = buildMonth(year, month);

  function shiftMonth(step: number) {
    const d = new Date(year, month + step, 1);
    setView({ year: d.getFullYear(), month: d.getMonth() });
  }

  function onPressDay(key: string) {
    if (!selectable.has(key)) return;
    if (!start || end) {          // เริ่มเลือกใหม่
      setStart(key);
      setEnd(null);
    } else if (key < start) {     // แตะวันก่อนวันเริ่ม ให้เป็นวันเริ่มใหม่
      setStart(key);
    } else {                      // วันเดียวกันหรือหลังวันเริ่ม ให้เป็นวันสิ้นสุด
      setEnd(key);
    }
  }

  function clear() {
    setStart(null);
    setEnd(null);
  }

  const hint = !start
    ? 'Select a start date.'
    : !end
      ? `Select an end date, or tap ${label(start)} again for one day.`
      : `Showing ${label(start)} - ${label(end)}`;

  return (
    <Modal visible={visible} transparent animationType='fade' onRequestClose={onClose}>
      <Pressable className='flex-1 items-center justify-center bg-black/40 px-8' onPress={onClose}>
        <Pressable className='w-full max-w-[340px] rounded-2xl bg-white p-4'>
          {/* หัวข้อ */}
          <View className='mb-3 flex-row items-center justify-between'>
            <Text className='text-[16px] font-bold'>Custom date range</Text>
            <Pressable onPress={onClose} hitSlop={8}>
              <Text className='text-[18px] text-gray-500'>✕</Text>
            </Pressable>
          </View>

          {/* ช่อง Start / End */}
          <View className='mb-3 flex-row gap-2'>
            <View
              className={`flex-1 rounded-xl border px-3 py-2 ${
                !start ? 'border-[#0F766E] bg-[#F0FDFA]' : 'border-gray-200'
              }`}
            >
              <Text className='text-[10px] text-gray-500'>Start date</Text>
              <Text className='font-bold'>{label(start)}</Text>
            </View>
            <View
              className={`flex-1 rounded-xl border px-3 py-2 ${
                start && !end ? 'border-[#0F766E] bg-[#F0FDFA]' : 'border-gray-200'
              }`}
            >
              <Text className='text-[10px] text-gray-500'>End date</Text>
              <Text className='font-bold'>{label(end)}</Text>
            </View>
          </View>

          {/* ปฏิทิน */}
          <View className='rounded-xl border border-gray-200 bg-gray-50 p-3'>
            <View className='mb-2 flex-row items-center justify-between'>
              <Pressable onPress={() => shiftMonth(-1)} hitSlop={8}>
                <Text className='px-2 text-[18px] text-gray-500'>‹</Text>
              </Pressable>
              <Text className='font-bold'>{MONTHS[month]} {year}</Text>
              <Pressable onPress={() => shiftMonth(1)} hitSlop={8}>
                <Text className='px-2 text-[18px] text-gray-500'>›</Text>
              </Pressable>
            </View>

            <View className='flex-row'>
              {WEEK.map(d => (
                <Text
                  key={d}
                  style={{ width: `${100 / 7}%` }}
                  className='text-center text-[10px] text-gray-500'
                >
                  {d}
                </Text>
              ))}
            </View>

            <View className='mt-1 flex-row flex-wrap'>
              {cells.map((day, i) => {
                if (day === null) {
                  return <View key={i} style={{ width: `${100 / 7}%` }} className='h-10' />;
                }
                const key = toKey(year, month, day);
                const can = selectable.has(key);
                const isEdge = key === start || key === end;
                const inRange = !!start && !!end && key > start && key < end;

                return (
                  <View
                    key={i}
                    style={{ width: `${100 / 7}%` }}
                    className='h-10 items-center justify-center'
                  >
                    <Pressable
                      disabled={!can}
                      onPress={() => onPressDay(key)}
                      className={`h-9 w-9 items-center justify-center rounded-lg ${
                        isEdge ? 'bg-[#0F766E]' : inRange ? 'bg-[#CCFBF1]' : ''
                      }`}
                    >
                      <Text
                        className={
                          isEdge
                            ? 'font-bold text-white'
                            : can
                              ? 'font-bold text-[#0F766E]'
                              : 'text-gray-300'
                        }
                      >
                        {day}
                      </Text>
                    </Pressable>
                  </View>
                );
              })}
            </View>
          </View>

          {/* คำอธิบายและปุ่ม */}
          <Text className='mt-3 text-[12px] font-bold'>{hint}</Text>
          <Text className='mb-3 text-[11px] text-gray-500'>
            Only dates with transactions are selectable.
          </Text>

          <View className='flex-row gap-2'>
            <Pressable
              onPress={clear}
              className='flex-1 items-center rounded-xl border border-gray-200 py-3'
            >
              <Text className='font-bold text-[#0F766E]'>Clear</Text>
            </Pressable>
            <Pressable
              disabled={!start || !end}
              onPress={() => { if (start && end) { onApply(start, end); onClose(); } }}
              className={`flex-1 items-center rounded-xl py-3 ${
                start && end ? 'bg-[#0F766E]' : 'bg-gray-200'
              }`}
            >
              <Text className={`font-bold ${start && end ? 'text-white' : 'text-gray-400'}`}>
                View results
              </Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}