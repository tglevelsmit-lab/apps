import React, { useMemo, useState } from 'react';
import { Alert, FlatList, ScrollView, Text, View } from 'react-native';
import { customerDue, deleteCustomer, getCustomer, listCustomers, saveCustomer } from '../db';
import { STATES, formatINR, isValidGstin, stateFromGstin, stateName } from '../gst';
import { useNav } from '../nav';
import { Btn, C, Card, Empty, Fab, Field, Header, Picker, Row, Search, s } from '../ui';

export function Customers() {
  const nav = useNav();
  const [q, setQ] = useState('');
  const data = useMemo(
    () => listCustomers(q.trim()).map((c) => ({ ...c, due: customerDue(c.id) })),
    [q, nav.version],
  );
  return (
    <View style={{ flex: 1 }}>
      <Header title="Customers" />
      <Search value={q} onChangeText={setQ} placeholder="Search name or phone" />
      <FlatList
        data={data}
        keyExtractor={(c) => String(c.id)}
        contentContainerStyle={{ paddingBottom: 96 }}
        ListEmptyComponent={<Empty text="No customers yet. Add customers once and pick them quickly while billing." />}
        renderItem={({ item: c }) => (
          <Card onPress={() => nav.push({ name: 'customerForm', id: c.id })}>
            <Row style={{ justifyContent: 'space-between' }}>
              <View style={{ flex: 1 }}>
                <Text style={s.h2}>{c.name}</Text>
                <Text style={s.muted}>{[c.phone, c.gstin].filter(Boolean).join(' · ') || 'No details'}</Text>
              </View>
              {c.due > 0 ? (
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={[s.muted, { fontSize: 11 }]}>Due</Text>
                  <Text style={{ color: C.warning, fontWeight: '700' }}>{formatINR(c.due)}</Text>
                </View>
              ) : null}
            </Row>
          </Card>
        )}
      />
      <Fab onPress={() => nav.push({ name: 'customerForm' })} />
    </View>
  );
}

export function CustomerForm({ id }: { id?: number }) {
  const nav = useNav();
  const existing = useMemo(() => (id ? getCustomer(id) : null), [id]);
  const [name, setName] = useState(existing?.name ?? '');
  const [phone, setPhone] = useState(existing?.phone ?? '');
  const [gstin, setGstin] = useState(existing?.gstin ?? '');
  const [address, setAddress] = useState(existing?.address ?? '');
  const [stateCode, setStateCode] = useState(existing?.stateCode ?? '');
  const gstinError = gstin.trim() && !isValidGstin(gstin) ? 'GSTIN should be 15 characters, e.g. 27AAPFU0939F1ZV' : '';

  function save() {
    if (!name.trim()) return Alert.alert('Name needed', 'Enter the customer name.');
    if (gstinError) return Alert.alert('Check GSTIN', gstinError);
    saveCustomer({ id, name: name.trim(), phone: phone.trim(), gstin: gstin.trim(), address: address.trim(), stateCode });
    nav.bump();
    nav.pop();
  }

  function remove() {
    if (!id) return;
    Alert.alert('Delete customer?', 'Their past invoices stay saved.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          deleteCustomer(id);
          nav.bump();
          nav.pop();
        },
      },
    ]);
  }

  return (
    <View style={{ flex: 1 }}>
      <Header title={existing ? 'Edit customer' : 'New customer'} onBack={nav.pop} />
      <ScrollView contentContainerStyle={{ padding: 12 }} keyboardShouldPersistTaps="handled">
        <Field label="Name *" value={name} onChangeText={setName} autoCapitalize="words" />
        <Field label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" maxLength={13} />
        <Field
          label="GSTIN (optional)"
          value={gstin}
          autoCapitalize="characters"
          maxLength={15}
          error={gstinError}
          onChangeText={(t) => {
            setGstin(t);
            const st = stateFromGstin(t);
            if (st) setStateCode(st);
          }}
        />
        <Picker
          label="State"
          valueLabel={stateCode ? `${stateName(stateCode)} (${stateCode})` : ''}
          options={STATES}
          getLabel={(st) => `${st.name} (${st.code})`}
          onSelect={(st) => setStateCode(st.code)}
        />
        <Field label="Address" value={address} onChangeText={setAddress} multiline />
        <Btn title="Save customer" onPress={save} />
        {existing ? (
          <>
            <Btn title="New invoice for this customer" kind="outline" style={{ marginTop: 10 }} onPress={() => nav.replace({ name: 'invoiceForm', customerId: existing.id })} />
            <Btn title="Delete customer" kind="ghost" style={{ marginTop: 10 }} onPress={remove} />
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}
