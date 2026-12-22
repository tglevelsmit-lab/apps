import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { InvoiceFilter, displayDate, listInvoices, todayISO } from '../db';
import { formatINR } from '../gst';
import { useNav } from '../nav';
import { Badge, C, Card, Empty, Fab, Header, Row, Search, s } from '../ui';

const FILTERS: { key: InvoiceFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'unpaid', label: 'Unpaid' },
  { key: 'paid', label: 'Paid' },
];

export default function Invoices() {
  const nav = useNav();
  const [filter, setFilter] = useState<InvoiceFilter>('all');
  const [q, setQ] = useState('');
  const data = useMemo(() => listInvoices(filter, q.trim()), [filter, q, nav.version]);
  const today = todayISO();

  return (
    <View style={{ flex: 1 }}>
      <Header title="Invoices" />
      <Search value={q} onChangeText={setQ} placeholder="Search customer or invoice no." />
      <Row style={{ paddingHorizontal: 12, paddingTop: 8 }}>
        {FILTERS.map((f) => (
          <Pressable
            key={f.key}
            onPress={() => setFilter(f.key)}
            style={{
              paddingVertical: 6,
              paddingHorizontal: 14,
              borderRadius: 999,
              backgroundColor: filter === f.key ? C.primary : '#fff',
              borderWidth: 1,
              borderColor: filter === f.key ? C.primary : C.border,
            }}
          >
            <Text style={{ color: filter === f.key ? '#fff' : C.text, fontWeight: '600' }}>{f.label}</Text>
          </Pressable>
        ))}
      </Row>
      <FlatList
        data={data}
        keyExtractor={(i) => String(i.id)}
        contentContainerStyle={{ paddingBottom: 96 }}
        ListEmptyComponent={<Empty text="No invoices here yet." />}
        renderItem={({ item: inv }) => {
          const overdue = !inv.paid && inv.dueDate && inv.dueDate < today;
          return (
            <Card onPress={() => nav.push({ name: 'invoiceView', id: inv.id })}>
              <Row style={{ justifyContent: 'space-between' }}>
                <View style={{ flex: 1 }}>
                  <Text style={s.h2} numberOfLines={1}>{inv.customerName}</Text>
                  <Text style={s.muted}>
                    {inv.number} · {displayDate(inv.date)}
                    {inv.dueDate && !inv.paid ? ` · due ${displayDate(inv.dueDate)}` : ''}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <Text style={s.amount}>{formatINR(inv.total)}</Text>
                  <Badge
                    text={inv.paid ? 'PAID' : overdue ? 'OVERDUE' : 'UNPAID'}
                    color={inv.paid ? C.success : overdue ? C.danger : C.warning}
                  />
                </View>
              </Row>
            </Card>
          );
        }}
      />
      <Fab onPress={() => nav.push({ name: 'invoiceForm' })} />
    </View>
  );
}
