import React, { useMemo, useState } from 'react';
import { Alert, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import {
  Customer,
  InvoiceLine,
  addDaysISO,
  getBusiness,
  getCustomer,
  getInvoice,
  listCustomers,
  listItems,
  saveInvoice,
  todayISO,
} from '../db';
import { GST_RATES, computeInvoice, formatINR, stateFromGstin, stateName, STATES } from '../gst';
import { useNav } from '../nav';
import { Btn, C, Card, Field, Header, Picker, Row, s } from '../ui';

const DUE_OPTIONS = [
  { label: 'No due date', days: -1 },
  { label: 'Due on receipt', days: 0 },
  { label: '7 days', days: 7 },
  { label: '15 days', days: 15 },
  { label: '30 days', days: 30 },
  { label: '45 days', days: 45 },
];

type LineState = { name: string; hsn: string; unit: string; qty: string; rate: string; gstRate: number };

const emptyLine = (): LineState => ({ name: '', hsn: '', unit: 'pcs', qty: '1', rate: '', gstRate: 18 });

function toNum(s: string): number {
  const n = parseFloat(s.replace(/,/g, ''));
  return Number.isFinite(n) ? n : 0;
}

function validDate(iso: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

export default function InvoiceForm({ id, customerId }: { id?: number; customerId?: number }) {
  const nav = useNav();
  const business = useMemo(() => getBusiness(), []);
  const taxEnabled = business.gstin.trim().length > 0;
  const existing = useMemo(() => (id ? getInvoice(id) : null), [id]);
  const customers = useMemo(() => listCustomers(), [nav.version]);
  const items = useMemo(() => listItems(), [nav.version]);

  const initialCustomer = existing?.invoice.customerId
    ? getCustomer(existing.invoice.customerId)
    : customerId
      ? getCustomer(customerId)
      : null;

  const [customer, setCustomer] = useState<Customer | null>(initialCustomer);
  const [custName, setCustName] = useState(existing?.invoice.customerName ?? initialCustomer?.name ?? '');
  const [custPhone, setCustPhone] = useState(existing?.invoice.customerPhone ?? initialCustomer?.phone ?? '');
  const [custGstin, setCustGstin] = useState(existing?.invoice.customerGstin ?? initialCustomer?.gstin ?? '');
  const [custAddress, setCustAddress] = useState(existing?.invoice.customerAddress ?? initialCustomer?.address ?? '');
  const [custState, setCustState] = useState(
    existing?.invoice.customerState || initialCustomer?.stateCode || business.stateCode,
  );
  const [date, setDate] = useState(existing?.invoice.date ?? todayISO());
  const [dueDays, setDueDays] = useState(existing ? -1 : 15);
  const [dueDate, setDueDate] = useState(existing?.invoice.dueDate ?? '');
  const [notes, setNotes] = useState(existing?.invoice.notes ?? '');
  const [lines, setLines] = useState<LineState[]>(
    existing?.lines.length
      ? existing.lines.map((l) => ({
          name: l.name,
          hsn: l.hsn,
          unit: l.unit,
          qty: String(l.qty),
          rate: String(l.rate),
          gstRate: l.gstRate,
        }))
      : [emptyLine()],
  );

  const interState = taxEnabled && custState !== '' && custState !== business.stateCode;
  const parsedLines: InvoiceLine[] = lines
    .filter((l) => l.name.trim() && toNum(l.qty) > 0)
    .map((l) => ({
      name: l.name.trim(),
      hsn: l.hsn.trim(),
      unit: l.unit.trim() || 'pcs',
      qty: toNum(l.qty),
      rate: toNum(l.rate),
      gstRate: l.gstRate,
    }));
  const totals = computeInvoice(parsedLines, interState, taxEnabled);

  const effectiveDue = existing && dueDays === -1 ? dueDate : dueDays >= 0 ? addDaysISO(date, dueDays) : '';

  function pickCustomer(c: Customer) {
    setCustomer(c);
    setCustName(c.name);
    setCustPhone(c.phone);
    setCustGstin(c.gstin);
    setCustAddress(c.address);
    setCustState(c.stateCode || stateFromGstin(c.gstin) || business.stateCode);
  }

  function updateLine(i: number, patch: Partial<LineState>) {
    setLines((ls) => ls.map((l, idx) => (idx === i ? { ...l, ...patch } : l)));
  }

  function save() {
    if (!custName.trim()) return Alert.alert('Customer needed', 'Enter or pick a customer name.');
    if (!validDate(date)) return Alert.alert('Invalid date', 'Use the format YYYY-MM-DD, e.g. 2026-12-23.');
    if (parsedLines.length === 0) return Alert.alert('Add an item', 'Add at least one item with a name and quantity.');
    if (parsedLines.some((l) => l.rate <= 0)) return Alert.alert('Check rates', 'Every item needs a rate above 0.');
    const newId = saveInvoice(
      {
        id: existing?.invoice.id,
        date,
        dueDate: effectiveDue,
        customerId: customer?.id ?? null,
        customerName: custName.trim(),
        customerGstin: custGstin.trim().toUpperCase(),
        customerPhone: custPhone.trim(),
        customerAddress: custAddress.trim(),
        customerState: custState,
        interState: interState ? 1 : 0,
        taxEnabled: taxEnabled ? 1 : 0,
        taxable: totals.taxable,
        cgst: totals.cgst,
        sgst: totals.sgst,
        igst: totals.igst,
        roundOff: totals.roundOff,
        total: totals.grandTotal,
        notes: notes.trim(),
      },
      parsedLines,
    );
    nav.bump();
    if (existing) nav.pop();
    else nav.replace({ name: 'invoiceView', id: newId });
  }

  return (
    <View style={{ flex: 1 }}>
      <Header title={existing ? `Edit ${existing.invoice.number}` : 'New Invoice'} onBack={nav.pop} />
      <ScrollView contentContainerStyle={{ paddingBottom: 140 }} keyboardShouldPersistTaps="handled">
        <Card>
          <Text style={[s.h2, { marginBottom: 10 }]}>Customer</Text>
          {customers.length > 0 ? (
            <Picker
              label="Pick saved customer"
              valueLabel={customer?.name ?? ''}
              placeholder="Choose from saved customers"
              options={customers}
              getLabel={(c) => (c.phone ? `${c.name} · ${c.phone}` : c.name)}
              onSelect={pickCustomer}
            />
          ) : null}
          <Field label="Customer name *" value={custName} onChangeText={(t) => { setCustName(t); setCustomer(null); }} autoCapitalize="words" />
          <Field label="Phone (for WhatsApp)" value={custPhone} onChangeText={setCustPhone} keyboardType="phone-pad" maxLength={13} />
          {taxEnabled ? (
            <>
              <Field
                label="Customer GSTIN (optional)"
                value={custGstin}
                autoCapitalize="characters"
                maxLength={15}
                onChangeText={(t) => {
                  setCustGstin(t);
                  const st = stateFromGstin(t);
                  if (st) setCustState(st);
                }}
              />
              <Picker
                label="Place of supply (customer state)"
                valueLabel={custState ? `${stateName(custState)} (${custState})` : ''}
                options={STATES}
                getLabel={(st) => `${st.name} (${st.code})`}
                onSelect={(st) => setCustState(st.code)}
              />
            </>
          ) : null}
          <Field label="Address (optional)" value={custAddress} onChangeText={setCustAddress} multiline />
        </Card>

        <Card>
          <Row>
            <View style={{ flex: 1 }}>
              <Field label="Invoice date (YYYY-MM-DD)" value={date} onChangeText={setDate} maxLength={10} />
            </View>
            <View style={{ flex: 1 }}>
              <Picker
                label="Payment due"
                valueLabel={
                  existing && dueDays === -1
                    ? dueDate ? `On ${dueDate}` : 'No due date'
                    : DUE_OPTIONS.find((d) => d.days === dueDays)?.label ?? ''
                }
                options={DUE_OPTIONS}
                getLabel={(d) => d.label}
                onSelect={(d) => {
                  setDueDays(d.days);
                  if (existing) setDueDate(d.days >= 0 ? addDaysISO(date, d.days) : '');
                }}
              />
            </View>
          </Row>
        </Card>

        <Card>
          <Text style={[s.h2, { marginBottom: 6 }]}>Items</Text>
          {lines.map((l, i) => (
            <View key={i} style={{ borderTopWidth: i ? 1 : 0, borderTopColor: C.border, paddingTop: i ? 12 : 0, marginTop: i ? 4 : 0 }}>
              {items.length > 0 ? (
                <Picker
                  label={`Item ${i + 1} — pick saved item`}
                  valueLabel=""
                  placeholder="Choose from saved items (optional)"
                  options={items}
                  getLabel={(it) => `${it.name} · ${formatINR(it.rate)} · ${it.gstRate}%`}
                  onSelect={(it) =>
                    updateLine(i, { name: it.name, hsn: it.hsn, unit: it.unit, rate: String(it.rate), gstRate: it.gstRate })
                  }
                />
              ) : null}
              <Field label="Item / service name" value={l.name} onChangeText={(t) => updateLine(i, { name: t })} />
              <Row>
                <View style={{ flex: 1 }}>
                  <Field label="Qty" value={l.qty} onChangeText={(t) => updateLine(i, { qty: t })} keyboardType="decimal-pad" />
                </View>
                <View style={{ flex: 1 }}>
                  <Field label="Unit" value={l.unit} onChangeText={(t) => updateLine(i, { unit: t })} />
                </View>
                <View style={{ flex: 1.4 }}>
                  <Field label="Rate (₹, excl. GST)" value={l.rate} onChangeText={(t) => updateLine(i, { rate: t })} keyboardType="decimal-pad" />
                </View>
              </Row>
              {taxEnabled ? (
                <>
                  <Row>
                    <View style={{ flex: 1 }}>
                      <Field label="HSN/SAC" value={l.hsn} onChangeText={(t) => updateLine(i, { hsn: t })} keyboardType="number-pad" maxLength={8} />
                    </View>
                    <View style={{ flex: 1.4 }}>
                      <Text style={s.label}>GST %</Text>
                      <GstRateInput value={l.gstRate} onChange={(r) => updateLine(i, { gstRate: r })} />
                    </View>
                  </Row>
                </>
              ) : null}
              <Row style={{ justifyContent: 'space-between' }}>
                <Text style={s.muted}>Line total: {formatINR(
                    computeInvoice([{ qty: toNum(l.qty), rate: toNum(l.rate), gstRate: l.gstRate }], interState, taxEnabled)
                      .lines[0].total,
                  )}</Text>
                {lines.length > 1 ? (
                  <Btn title="Remove" kind="ghost" small onPress={() => setLines((ls) => ls.filter((_, idx) => idx !== i))} />
                ) : null}
              </Row>
            </View>
          ))}
          <Btn title="+ Add another item" kind="outline" style={{ marginTop: 10 }} onPress={() => setLines((ls) => [...ls, emptyLine()])} />
        </Card>

        <Card>
          <Field label="Notes (optional)" value={notes} onChangeText={setNotes} multiline placeholder="e.g. Thank you for your business" />
        </Card>

        <Card>
          <TotalRow label="Taxable value" value={totals.taxable} />
          {taxEnabled && !interState ? (
            <>
              <TotalRow label="CGST" value={totals.cgst} />
              <TotalRow label="SGST" value={totals.sgst} />
            </>
          ) : null}
          {taxEnabled && interState ? <TotalRow label="IGST (inter-state)" value={totals.igst} /> : null}
          {totals.roundOff !== 0 ? <TotalRow label="Round off" value={totals.roundOff} /> : null}
          <View style={{ borderTopWidth: 1, borderTopColor: C.border, marginTop: 6, paddingTop: 8 }}>
            <TotalRow label="Total" value={totals.grandTotal} bold />
          </View>
          {!taxEnabled ? (
            <Text style={[s.muted, { marginTop: 6 }]}>
              No GST is charged because your business GSTIN is not set. Add it in Settings to issue tax invoices.
            </Text>
          ) : null}
        </Card>
      </ScrollView>
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: 12, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: C.border }}>
        <Btn title={existing ? 'Save changes' : `Save invoice · ${formatINR(totals.grandTotal)}`} onPress={save} />
      </View>
    </View>
  );
}

function TotalRow({ label, value, bold }: { label: string; value: number; bold?: boolean }) {
  return (
    <Row style={{ justifyContent: 'space-between', paddingVertical: 3 }}>
      <Text style={bold ? s.h2 : { color: C.text }}>{label}</Text>
      <Text style={bold ? [s.h2, { color: C.primary }] : { color: C.text }}>{formatINR(value)}</Text>
    </Row>
  );
}

export function GstRateInput({ value, onChange }: { value: number; onChange: (r: number) => void }) {
  const [custom, setCustom] = useState(GST_RATES.includes(value) ? '' : String(value));
  return (
    <View>
      <Row style={{ flexWrap: 'wrap', gap: 6 }}>
        {GST_RATES.map((r) => (
          <Pressable
            key={r}
            onPress={() => {
              setCustom('');
              onChange(r);
            }}
            style={{
              paddingVertical: 6,
              paddingHorizontal: 10,
              borderRadius: 8,
              borderWidth: 1,
              borderColor: value === r && !custom ? C.primary : C.border,
              backgroundColor: value === r && !custom ? C.primaryLight : '#fff',
            }}
          >
            <Text style={{ fontWeight: '600', color: C.text }}>{r}%</Text>
          </Pressable>
        ))}
        <TextInput
          value={custom}
          onChangeText={(t) => {
            setCustom(t);
            const n = parseFloat(t);
            if (Number.isFinite(n) && n >= 0 && n <= 100) onChange(n);
          }}
          placeholder="Other"
          placeholderTextColor="#9ca3af"
          keyboardType="decimal-pad"
          style={{ borderWidth: 1, borderColor: custom ? C.primary : C.border, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 4, minWidth: 60, color: C.text }}
        />
      </Row>
    </View>
  );
}
