import React, { useMemo, useState } from 'react';
import { Alert, Linking, ScrollView, Text, View } from 'react-native';
import { deleteInvoice, displayDate, getBusiness, getInvoice, setInvoicePaid, todayISO } from '../db';
import { computeInvoice, formatINR, stateName } from '../gst';
import { useNav } from '../nav';
import { printInvoice, shareInvoicePdf } from '../pdf';
import { Badge, Btn, C, Card, Header, Row, s } from '../ui';

function waNumber(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) return '91' + digits;
  if (digits.length === 11 && digits.startsWith('0')) return '91' + digits.slice(1);
  return digits;
}

export default function InvoiceView({ id }: { id: number }) {
  const nav = useNav();
  const [busy, setBusy] = useState(false);
  const data = useMemo(() => getInvoice(id), [id, nav.version]);
  const business = useMemo(() => getBusiness(), [nav.version]);

  if (!data) {
    return (
      <View style={{ flex: 1 }}>
        <Header title="Invoice" onBack={nav.pop} />
        <Text style={{ padding: 20 }}>This invoice was deleted.</Text>
      </View>
    );
  }
  const { invoice: inv, lines } = data;
  const totals = computeInvoice(lines, inv.interState === 1, inv.taxEnabled === 1);
  const overdue = !inv.paid && inv.dueDate && inv.dueDate < todayISO();

  async function run(fn: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      Alert.alert('Something went wrong', String(e instanceof Error ? e.message : e));
    } finally {
      setBusy(false);
    }
  }

  function sendReminder() {
    if (!inv.customerPhone) return Alert.alert('No phone number', 'Add the customer phone number to send a WhatsApp reminder.');
    const msg =
      `Hello ${inv.customerName}, this is a reminder from ${business.name} for invoice ${inv.number} ` +
      `dated ${displayDate(inv.date)} of ${formatINR(inv.total)}` +
      (inv.dueDate ? `, due on ${displayDate(inv.dueDate)}` : '') +
      '.' +
      (business.upiId ? ` You can pay via UPI to ${business.upiId}.` : '') +
      ' Thank you!';
    Linking.openURL(`https://wa.me/${waNumber(inv.customerPhone)}?text=${encodeURIComponent(msg)}`).catch(() =>
      Alert.alert('WhatsApp not available', 'Could not open WhatsApp on this phone.'),
    );
  }

  function togglePaid() {
    setInvoicePaid(inv.id, !inv.paid);
    nav.bump();
  }

  function remove() {
    Alert.alert('Delete invoice?', `${inv.number} will be permanently deleted.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          deleteInvoice(inv.id);
          nav.bump();
          nav.pop();
        },
      },
    ]);
  }

  return (
    <View style={{ flex: 1 }}>
      <Header
        title={inv.number}
        onBack={nav.pop}
        right={<Btn title="Edit" kind="ghost" small style={{ backgroundColor: '#ffffff22' }} onPress={() => nav.push({ name: 'invoiceForm', id: inv.id })} />}
      />
      <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
        <Card>
          <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <View style={{ flex: 1 }}>
              <Text style={s.h2}>{inv.customerName}</Text>
              {inv.customerPhone ? <Text style={s.muted}>{inv.customerPhone}</Text> : null}
              {inv.customerGstin ? <Text style={s.muted}>GSTIN {inv.customerGstin}</Text> : null}
              {inv.taxEnabled && inv.customerState ? <Text style={s.muted}>Place of supply: {stateName(inv.customerState)}</Text> : null}
            </View>
            <Badge text={inv.paid ? 'PAID' : overdue ? 'OVERDUE' : 'UNPAID'} color={inv.paid ? C.success : overdue ? C.danger : C.warning} />
          </Row>
          <Text style={[s.muted, { marginTop: 8 }]}>
            Date {displayDate(inv.date)}
            {inv.dueDate ? ` · Due ${displayDate(inv.dueDate)}` : ''}
            {inv.paid && inv.paidDate ? ` · Paid ${displayDate(inv.paidDate)}` : ''}
          </Text>
        </Card>

        <Card>
          {totals.lines.map((l, i) => (
            <Row key={i} style={{ justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: C.border }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: C.text, fontWeight: '600' }}>{lines[i].name}</Text>
                <Text style={s.muted}>
                  {l.qty} {lines[i].unit} × {formatINR(l.rate)}
                  {inv.taxEnabled ? ` · GST ${l.gstRate}%` : ''}
                </Text>
              </View>
              <Text style={{ color: C.text, fontWeight: '600' }}>{formatINR(l.total)}</Text>
            </Row>
          ))}
          <View style={{ marginTop: 8 }}>
            <Line label="Taxable value" value={totals.taxable} />
            {inv.taxEnabled && !inv.interState ? (
              <>
                <Line label="CGST" value={totals.cgst} />
                <Line label="SGST" value={totals.sgst} />
              </>
            ) : null}
            {inv.taxEnabled && inv.interState ? <Line label="IGST" value={totals.igst} /> : null}
            {totals.roundOff !== 0 ? <Line label="Round off" value={totals.roundOff} /> : null}
            <Row style={{ justifyContent: 'space-between', marginTop: 6 }}>
              <Text style={s.h2}>Total</Text>
              <Text style={[s.h2, { color: C.primary, fontSize: 20 }]}>{formatINR(inv.total)}</Text>
            </Row>
          </View>
          {inv.notes ? <Text style={[s.muted, { marginTop: 8 }]}>Notes: {inv.notes}</Text> : null}
        </Card>

        <View style={{ padding: 12, gap: 10 }}>
          <Btn title={busy ? 'Preparing PDF…' : 'Share PDF (WhatsApp, email…)'} disabled={busy} onPress={() => run(() => shareInvoicePdf(business, inv, lines))} />
          <Row>
            <Btn title="Print" kind="outline" style={{ flex: 1 }} disabled={busy} onPress={() => run(() => printInvoice(business, inv, lines))} />
            {!inv.paid ? <Btn title="WhatsApp reminder" kind="outline" style={{ flex: 1.4 }} onPress={sendReminder} /> : null}
          </Row>
          <Btn title={inv.paid ? 'Mark as unpaid' : '✓ Mark as paid'} kind={inv.paid ? 'outline' : 'primary'} onPress={togglePaid} />
          <Btn title="Delete invoice" kind="ghost" onPress={remove} style={{ marginTop: 6 }} />
        </View>
      </ScrollView>
    </View>
  );
}

function Line({ label, value }: { label: string; value: number }) {
  return (
    <Row style={{ justifyContent: 'space-between', paddingVertical: 2 }}>
      <Text style={{ color: C.muted }}>{label}</Text>
      <Text style={{ color: C.text }}>{formatINR(value)}</Text>
    </Row>
  );
}
