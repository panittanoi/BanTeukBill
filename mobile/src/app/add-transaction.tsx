import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useApi } from '@/lib/api';

type Category = {
  id: number;
  name: string;
  type: string;
  icon: string | null;
  is_default: boolean;
};

// ตรงกับ JSON ของ GET /transactions/{id}
type TransactionDetail = {
  id: number;
  type: 'income' | 'expense';
  category_id: number | null;
  amount_satang: number;
  transaction_at: string;
  note: string | null;
};

const TEAL = '#0F766E';

export default function AddTransactionScreen() {
  const insets = useSafeAreaInsets();
  const { apiFetch } = useApi();

  // มี id = โหมดแก้ไข
  const { id } = useLocalSearchParams<{ id?: string }>();
  const isEdit = !!id;

  const [type, setType] = useState<'expense' | 'income'>('expense');
  const [date, setDate] = useState(new Date());
  const [showPicker, setShowPicker] = useState(false);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [categories, setCategories] = useState<Category[]>([]);
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [initialCategoryId, setInitialCategoryId] = useState<number | null>(null);
  const [loaded, setLoaded] = useState(!isEdit); // โหมดเพิ่มพร้อมทันที
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // โหมดแก้ไข: โหลดข้อมูลเดิมมาใส่ฟอร์ม
  useEffect(() => {
    if (!isEdit) return;
    apiFetch<TransactionDetail>(`/transactions/${id}`)
      .then(t => {
        setType(t.type);
        setAmount(String(t.amount_satang / 100));
        setNote(t.note ?? '');
        setDate(new Date(t.transaction_at));
        setInitialCategoryId(t.category_id);
        setLoaded(true);
      })
      .catch(e => setError(e.message));
  }, [id]);

  // โหลดหมวดใหม่ทุกครั้งที่สลับ Expense/Income (รอข้อมูลเดิมโหลดก่อน)
  useEffect(() => {
    if (!loaded) return;
    let cancelled = false;
    setCategories([]);
    apiFetch<{ items: Category[] }>(`/categories?type=${type}`)
      .then(d => {
        if (cancelled) return;
        setCategories(d.items);
        setCategoryId(prev => {
          // คงหมวดที่เลือกไว้ถ้ายังอยู่ในชุดนี้ ไม่งั้นเลือกตัวแรก
          const keep = d.items.find(c => c.id === (prev ?? initialCategoryId));
          return keep ? keep.id : d.items[0]?.id ?? null;
        });
      })
      .catch(e => !cancelled && setError(e.message));
    return () => { cancelled = true; };
  }, [type, loaded]);

  async function save() {
    if (saving) return;
    setError('');

    const value = parseFloat(amount.replace(/,/g, ''));
    if (!value || value <= 0) return setError('Enter an amount greater than 0.');
    if (categoryId === null) return setError('Select a category.');

    // โหมดเพิ่ม: วันที่ที่เลือก + เวลาปัจจุบัน
    // โหมดแก้ไข: คงเวลาเดิมของรายการ (date มีเวลาเดิมติดมาแล้ว)
    const now = new Date();
    const at = isEdit
      ? new Date(
          date.getFullYear(), date.getMonth(), date.getDate(),
          date.getHours(), date.getMinutes(), date.getSeconds(),
        )
      : new Date(
          date.getFullYear(), date.getMonth(), date.getDate(),
          now.getHours(), now.getMinutes(), now.getSeconds(),
        );

    setSaving(true);
    try {
      await apiFetch(isEdit ? `/transactions/${id}` : '/transactions', {
        method: isEdit ? 'PUT' : 'POST',
        body: JSON.stringify({
          type,
          category_id: categoryId,
          amount_satang: Math.round(value * 100),
          note: note.trim(),
          transaction_at: at.toISOString(),
        }),
      });
      router.back();
    } catch (e: any) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  const dateText = date.toLocaleDateString('en-US', {
    weekday: 'short', month: 'short', day: 'numeric', year: 'numeric',
  });

  return (
    <View style={{ flex: 1, backgroundColor: '#FAFAFA' }}>
      {/* Header */}
      <View
        style={{ backgroundColor: TEAL, paddingTop: insets.top + 8 }}
        className='flex-row items-center justify-between rounded-b-[32px] px-4 pb-6'
      >
        <Pressable
          onPress={() => router.back()}
          className='h-10 w-10 items-center justify-center rounded-xl bg-white/15'
        >
          <Ionicons name='chevron-back' size={22} color='white' />
        </Pressable>
        <Text className='text-[20px] font-bold text-white'>
          {isEdit ? 'Edit transaction' : 'New transaction'}
        </Text>
        <View className='h-10 w-10 items-center justify-center'>
          <Ionicons name='camera-outline' size={24} color='white' />
        </View>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 24 }}
          keyboardShouldPersistTaps='handled'
          showsVerticalScrollIndicator={false}
        >
          {/* Expense / Income */}
          <View className='mb-4 flex-row rounded-2xl border border-gray-200 bg-white p-1'>
            {(['expense', 'income'] as const).map(t => {
              const active = type === t;
              return (
                <Pressable
                  key={t}
                  onPress={() => setType(t)}
                  className={`flex-1 flex-row items-center justify-center gap-2 rounded-xl py-3 ${
                    active ? 'bg-orange-500' : ''
                  }`}
                >
                  <View
                    className={`h-2 w-2 rounded-full ${active ? 'bg-white' : 'bg-gray-500'}`}
                  />
                  <Text className={`font-bold ${active ? 'text-white' : 'text-gray-500'}`}>
                    {t === 'expense' ? 'Expense' : 'Income'}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Date */}
          <View className='mb-4 flex-row items-center rounded-2xl border border-gray-200 bg-white px-4 py-3'>
            <Ionicons name='calendar-outline' size={20} color={TEAL} />
            <Text className='ml-3 flex-1 font-bold'>{dateText}</Text>
            <Pressable onPress={() => setShowPicker(true)} hitSlop={8}>
              <Text className='text-[13px] font-bold text-[#0F766E]'>Change date</Text>
            </Pressable>
          </View>
          
          {/* iOS: แสดงใน Modal กลางจอ */}
          {Platform.OS === 'ios' && (
            <Modal
              visible={showPicker}
              transparent
              animationType='fade'
              onRequestClose={() => setShowPicker(false)}
            >
              <Pressable
                className='flex-1 items-center justify-center bg-black/40 px-6'
                onPress={() => setShowPicker(false)}
              >
                <Pressable className='w-full rounded-2xl bg-white p-3'>
                  <DateTimePicker
                    value={date}
                    mode='date'
                    display='inline'
                    themeVariant='light'
                    accentColor={TEAL}
                    maximumDate={new Date()}
                    onChange={(_, d) => {
                      if (d) setDate(d);
                    }}
                  />
                  <Pressable
                    onPress={() => setShowPicker(false)}
                    className='mt-2 items-center rounded-xl bg-[#0F766E] py-3'
                  >
                    <Text className='font-bold text-white'>Done</Text>
                  </Pressable>
                </Pressable>
              </Pressable>
            </Modal>
          )}

          {/* Android: dialog ของระบบ */}
          {Platform.OS === 'android' && showPicker && (
            <DateTimePicker
              value={date}
              mode='date'
              display='default'
              maximumDate={new Date()}
              onChange={(_, d) => {
                setShowPicker(false);
                if (d) setDate(d);
              }}
            />
          )}

          {/* Amount */}
          <Text className='mb-2 text-[13px] font-bold text-gray-500'>Amount</Text>
          <View className='mb-4 flex-row items-center rounded-2xl border-2 border-[#0F766E] bg-white px-4'>
            <TextInput
              value={amount}
              onChangeText={setAmount}
              placeholder='0.00'
              placeholderTextColor='#9CA3AF'
              keyboardType='decimal-pad'
              className='flex-1 py-3 text-[28px] font-bold text-[#0F766E]'
            />
            <View className='rounded-lg bg-[#F0FDFA] px-3 py-1'>
              <Text className='text-[13px] font-bold text-[#0F766E]'>THB (฿)</Text>
            </View>
          </View>

          {/* Note */}
          <Text className='mb-2 text-[13px] font-bold text-gray-500'>Note</Text>
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder='Add a note (e.g. lunch)'
            placeholderTextColor='#9CA3AF'
            className='mb-4 rounded-2xl border border-gray-200 bg-white px-4 py-3'
          />

          {/* Category */}
          <Text className='mb-2 text-[13px] font-bold text-gray-500'>Category</Text>
          <View className='mb-4 flex-row flex-wrap justify-between'>
            {categories.map(c => {
              const selected = c.id === categoryId;
              return (
                <Pressable
                  key={c.id}
                  onPress={() => setCategoryId(c.id)}
                  style={{ width: '31%' }}
                  className={`mb-3 items-center rounded-2xl border py-3 ${
                    selected ? 'border-[#0F766E] bg-[#F0FDFA]' : 'border-gray-200 bg-white'
                  }`}
                >
                  <View
                    className={`mb-2 h-10 w-10 items-center justify-center rounded-full ${
                      selected ? 'bg-[#0F766E]' : 'bg-gray-100'
                    }`}
                  >
                    <Ionicons
                      name={(c.icon ?? 'ellipsis-horizontal') as any}
                      size={20}
                      color={selected ? 'white' : TEAL}
                    />
                  </View>
                  <Text
                    numberOfLines={1}
                    className={`text-[12px] ${selected ? 'font-bold text-[#0F766E]' : ''}`}
                  >
                    {c.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {error ? <Text className='mb-3 text-[12px] text-red-500'>{error}</Text> : null}

          {/* Save */}
          <Pressable
            onPress={save}
            disabled={saving || !loaded}
            className={`items-center rounded-full py-4 ${
              saving || !loaded ? 'bg-[#0F766E]/60' : 'bg-[#0F766E]'
            }`}
          >
            <Text className='text-[16px] font-bold text-white'>
              {saving ? 'Saving...' : isEdit ? 'Save changes' : 'Save transaction'}
            </Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}