export type Transaction = {
  id: number;
  title: string;
  account: string;
  time: string;
  date: string; // รูปแบบ 'YYYY-MM-DD'
  amount: number;
};

export const transactions: Transaction[] = [
  { id: 1, title: 'Savoey Dining', account: 'SCB', time: '13:24', date: '2026-12-15', amount: -450 },
  { id: 2, title: 'Central World', account: 'KBANK', time: '11:15', date: '2026-12-15', amount: -1200 },
  { id: 3, title: 'Salary transfer', account: 'KBANK', time: '08:00', date: '2026-12-14', amount: 24000 },
  { id: 4, title: 'BTS Skytrain', account: 'KTB', time: '18:30', date: '2026-12-14', amount: -59 },
];