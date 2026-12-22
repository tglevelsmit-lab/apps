import React, { useMemo } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { dashboardStats, displayDate, getBusiness, listInvoices, todayISO } from '../db';
import { formatINR } from '../gst';
import { useNav } from '../nav';
import { Badge, Btn, C, Card, Header, Row, s } from '../ui';

export default function Home() {
  const nav = useNav();
  const stats = useMemo(() => dashboardStats(), [nav.version]);
  const recent = useMemo(() => listInvoices('all').slice(0, 5), [nav.version]);
  const business = useMemo(() => getBusiness(), [nav.version]);
  const today = todayISO();

  return (
    <View style={{ flex: 1 }}>
      <Header title={business.name || 'GST Billing'} />
      <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
        <Row style={{ marginHorizontal: 12, marginTop: 12 }}>
          <Stat label="Sales this month" value={formatINR(stats.monthSales)} sub={`${stats.monthCount} invoices`} />
          <Stat
            label="Unpaid"
            value={formatINR(stats.unpaidTotal)}
            sub={`${stats.unpaidCount} invoices${stats.overdueCount ? ` · ${stats.overdueCount} overdue` : ''}`}
            color={stats.unpaidTotal > 0 ? C.warning : C.text}
          />
        </Row>

        <View style={{ margin: 12 }}>
          <Btn title="+  New Invoice" onPress={() => nav.push({ name: 'invoiceForm' })} />
        </View>

        <Row style={{ marginHorizontal: 12, justifyContent: 'space-between' }}>
          <Text style={s.h2}>Recent invoices</Text>
          {recent.length ? <Btn title="See all" kind="ghost" small onPress={() => nav.setTab('invoices')} /> : null}
        </Row>
        {recent.length === 0 ? (
          <Card>
            <Text style={s.muted}>No invoices yet. Tap “New Invoice” to create your first GST invoice in under a minute.</Text>
          </Card>
        ) : (
          recent.map((inv) => {
            const overdue = !inv.paid && inv.dueDate && inv.dueDate < today;
            return (
              <Card key={inv.id} onPress={() => nav.push({ name: 'invoiceView', id: inv.id })}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.h2} numberOfLines={1}>{inv.customerName}</Text>
                    <Text style={s.muted}>{inv.number} · {displayDate(inv.date)}</Text>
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
          })
        )}
      </ScrollView>
    </View>
  );
}

function Stat({ label, value, sub, color = C.text }: { label: string; value: string; sub: string; color?: string }) {
  return (
    <View style={{ flex: 1, backgroundColor: '#fff', borderRadius: 12, padding: 14, borderWidth: 1, borderColor: C.border }}>
      <Text style={s.muted}>{label}</Text>
      <Text style={{ fontSize: 19, fontWeight: '800', color, marginVertical: 4 }} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={[s.muted, { fontSize: 12 }]}>{sub}</Text>
    </View>
  );
}
