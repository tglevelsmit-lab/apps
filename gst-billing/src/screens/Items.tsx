import React, { useMemo, useState } from 'react';
import { Alert, FlatList, ScrollView, Text, View } from 'react-native';
import { deleteItem, getBusiness, getItem, listItems, saveItem } from '../db';
import { formatINR } from '../gst';
import { useNav } from '../nav';
import { Btn, Card, Empty, Fab, Field, Header, Row, Search, s } from '../ui';
import { GstRateInput } from './InvoiceForm';

export function Items() {
  const nav = useNav();
  const [q, setQ] = useState('');
  const data = useMemo(() => listItems(q.trim()), [q, nav.version]);
  return (
    <View style={{ flex: 1 }}>
      <Header title="Items & Services" />
      <Search value={q} onChangeText={setQ} placeholder="Search item or HSN" />
      <FlatList
        data={data}
        keyExtractor={(i) => String(i.id)}
        contentContainerStyle={{ paddingBottom: 96 }}
        ListEmptyComponent={<Empty text="Save your products and services here with price and GST rate, then add them to invoices in one tap." />}
        renderItem={({ item }) => (
          <Card onPress={() => nav.push({ name: 'itemForm', id: item.id })}>
            <Row style={{ justifyContent: 'space-between' }}>
              <View style={{ flex: 1 }}>
                <Text style={s.h2}>{item.name}</Text>
                <Text style={s.muted}>
                  {item.hsn ? `HSN ${item.hsn} · ` : ''}GST {item.gstRate}% · per {item.unit}
                </Text>
              </View>
              <Text style={s.amount}>{formatINR(item.rate)}</Text>
            </Row>
          </Card>
        )}
      />
      <Fab onPress={() => nav.push({ name: 'itemForm' })} />
    </View>
  );
}

export function ItemForm({ id }: { id?: number }) {
  const nav = useNav();
  const existing = useMemo(() => (id ? getItem(id) : null), [id]);
  const taxEnabled = useMemo(() => getBusiness().gstin.trim().length > 0, []);
  const [name, setName] = useState(existing?.name ?? '');
  const [hsn, setHsn] = useState(existing?.hsn ?? '');
  const [unit, setUnit] = useState(existing?.unit ?? 'pcs');
  const [rate, setRate] = useState(existing ? String(existing.rate) : '');
  const [gstRate, setGstRate] = useState(existing?.gstRate ?? 18);

  function save() {
    const r = parseFloat(rate);
    if (!name.trim()) return Alert.alert('Name needed', 'Enter the item or service name.');
    if (!Number.isFinite(r) || r < 0) return Alert.alert('Check price', 'Enter a valid price.');
    saveItem({ id, name: name.trim(), hsn: hsn.trim(), unit: unit.trim() || 'pcs', rate: r, gstRate });
    nav.bump();
    nav.pop();
  }

  function remove() {
    if (!id) return;
    Alert.alert('Delete item?', 'Past invoices are not affected.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          deleteItem(id);
          nav.bump();
          nav.pop();
        },
      },
    ]);
  }

  return (
    <View style={{ flex: 1 }}>
      <Header title={existing ? 'Edit item' : 'New item'} onBack={nav.pop} />
      <ScrollView contentContainerStyle={{ padding: 12 }} keyboardShouldPersistTaps="handled">
        <Field label="Item / service name *" value={name} onChangeText={setName} />
        <Row>
          <View style={{ flex: 1.4 }}>
            <Field label="Price (₹, excl. GST) *" value={rate} onChangeText={setRate} keyboardType="decimal-pad" />
          </View>
          <View style={{ flex: 1 }}>
            <Field label="Unit" value={unit} onChangeText={setUnit} placeholder="pcs, kg, hr" />
          </View>
        </Row>
        {taxEnabled ? (
          <>
            <Field label="HSN / SAC code" value={hsn} onChangeText={setHsn} keyboardType="number-pad" maxLength={8} />
            <Text style={s.label}>GST rate</Text>
            <GstRateInput value={gstRate} onChange={setGstRate} />
            <View style={{ height: 16 }} />
          </>
        ) : null}
        <Btn title="Save item" onPress={save} />
        {existing ? <Btn title="Delete item" kind="ghost" style={{ marginTop: 10 }} onPress={remove} /> : null}
      </ScrollView>
    </View>
  );
}
