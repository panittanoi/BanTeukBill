import { useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';

const periods = [
  { id: 'today', label: 'Today', desc: "Only today's transactions" },
  { id: 'week', label: 'This week', desc: 'Last 7 days' },
  { id: 'month', label: 'This month', desc: 'Current month' },
  { id: 'custom', label: 'Custom range', desc: 'Choose start and end dates' },
];

type Props = {
  value: string;
  onChange: (id: string) => void;
  onCustom: () => void;
};

export default function PeriodPicker({ value, onChange, onCustom }: Props) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        className='rounded-full bg-[#F0FDFA] px-3 py-1'
      >
        <Text className='text-[13px] font-bold text-[#0F766E]'>
          {periods.find(p => p.id === value)?.label}
        </Text>
      </Pressable>

      <Modal visible={open} transparent animationType='fade' onRequestClose={() => setOpen(false)}>
        <Pressable className='flex-1 justify-center bg-black/40 px-10' onPress={() => setOpen(false)}>
          <Pressable className='w-full max-w-[340px] rounded-2xl bg-white p-4'>
            <View className='mb-1 flex-row items-center justify-between'>
              <Text className='text-[16px] font-bold'>Choose date range</Text>
              <Pressable onPress={() => setOpen(false)} hitSlop={8}>
                <Text className='text-[18px] text-gray-500'>✕</Text>
              </Pressable>
            </View>
            <Text className='mb-3 text-[12px] text-gray-500'>
              Select a period to filter transactions
            </Text>

            {periods.map(p => {
              const selected = p.id === value;
              return (
                <Pressable
                  key={p.id}
                  onPress={() => {
                    setOpen(false);
                    if (p.id === 'custom') onCustom();
                    else onChange(p.id);
                  }}
                  className={`mb-2 flex-row items-center rounded-xl border p-3 ${
                    selected ? 'border-[#0F766E] bg-[#F0FDFA]' : 'border-gray-200 bg-white'
                  }`}
                >
                  <View className='flex-1'>
                    <Text className='font-bold'>{p.label}</Text>
                    <Text className='text-[11px] text-gray-500'>{p.desc}</Text>
                  </View>
                  {p.id === 'custom' ? (
                    <Text className='text-gray-400'>›</Text>
                  ) : (
                    <View
                      className={`h-4 w-4 rounded-full border ${
                        selected ? 'border-[#0F766E] bg-[#0F766E]' : 'border-gray-300'
                      }`}
                    />
                  )}
                </Pressable>
              );
            })}
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}