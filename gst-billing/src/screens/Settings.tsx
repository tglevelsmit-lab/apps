import React, { useMemo, useState } from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';
import { Business, getBusiness, saveBusiness } from '../db';
import { STATES, isValidGstin, stateFromGstin, stateName } from '../gst';
import { useNav } from '../nav';
import { Btn, C, Card, Field, Header, Picker, s } from '../ui';

/** Business profile. Used both for first-run setup and from the Settings tab. */
export default function Settings({ onboarding, onDone }: { onboarding?: boolean; onDone?: () => void }) {
  const nav = useNav();
  const initial = useMemo(() => getBusiness(), []);
  const [b, setB] = useState<Business>(initial);
  const set = (patch: Partial<Business>) => setB((x) => ({ ...x, ...patch }));
  const gstinError = b.gstin.trim() && !isValidGstin(b.gstin) ? 'GSTIN should be 15 characters, e.g. 27AAPFU0939F1ZV' : '';

  function save() {
    if (!b.name.trim()) return Alert.alert('Business name needed', 'Enter your shop or business name.');
    if (gstinError) return Alert.alert('Check GSTIN', gstinError);
    if (!b.stateCode) return Alert.alert('State needed', 'Choose your business state.');
    const next = Math.max(1, Math.floor(Number(b.nextNumber) || 1));
    saveBusiness({ ...b, name: b.name.trim(), gstin: b.gstin.trim(), nextNumber: next });
    nav.bump();
    if (onDone) onDone();
    else Alert.alert('Saved', 'Business details updated.');
  }

  return (
    <View style={{ flex: 1 }}>
      <Header title={onboarding ? 'Set up your business' : 'Business settings'} />
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
        {onboarding ? (
          <Card style={{ backgroundColor: C.primaryLight, borderColor: C.primaryLight }}>
            <Text style={[s.h2, { color: C.primaryDark }]}>Welcome 👋</Text>
            <Text style={{ color: C.primaryDark, marginTop: 4 }}>
              Add your business details once. They appear on every invoice. You can change them anytime in Settings.
            </Text>
          </Card>
        ) : null}
        <Card>
          <Field label="Business name *" value={b.name} onChangeText={(t) => set({ name: t })} autoCapitalize="words" />
          <Field
            label="GSTIN (leave empty if not GST registered)"
            value={b.gstin}
            autoCapitalize="characters"
            maxLength={15}
            error={gstinError}
            onChangeText={(t) => {
              const st = stateFromGstin(t);
              set(st ? { gstin: t, stateCode: st } : { gstin: t });
            }}
          />
          <Picker
            label="Business state *"
            valueLabel={b.stateCode ? `${stateName(b.stateCode)} (${b.stateCode})` : ''}
            options={STATES}
            getLabel={(st) => `${st.name} (${st.code})`}
            onSelect={(st) => set({ stateCode: st.code })}
          />
          <Field label="Address" value={b.address} onChangeText={(t) => set({ address: t })} multiline />
          <Field label="Phone" value={b.phone} onChangeText={(t) => set({ phone: t })} keyboardType="phone-pad" />
          <Field label="Email" value={b.email} onChangeText={(t) => set({ email: t })} keyboardType="email-address" autoCapitalize="none" />
        </Card>
        <Card>
          <Text style={[s.h2, { marginBottom: 10 }]}>Payments</Text>
          <Field label="UPI ID (shown on invoice)" value={b.upiId} onChangeText={(t) => set({ upiId: t })} autoCapitalize="none" placeholder="yourname@okbank" />
          <Field label="Bank details" value={b.bankDetails} onChangeText={(t) => set({ bankDetails: t })} multiline placeholder={'Bank, A/c no., IFSC'} />
        </Card>
        <Card>
          <Text style={[s.h2, { marginBottom: 10 }]}>Invoice numbering</Text>
          <Field label="Prefix" value={b.invoicePrefix} onChangeText={(t) => set({ invoicePrefix: t })} autoCapitalize="characters" />
          <Field
            label="Next invoice number"
            value={String(b.nextNumber)}
            onChangeText={(t) => set({ nextNumber: Number(t.replace(/\D/g, '')) || 0 })}
            keyboardType="number-pad"
          />
          <Text style={s.muted}>
            Next invoice: {b.invoicePrefix}
            {String(Math.max(1, b.nextNumber || 1)).padStart(4, '0')}
          </Text>
          <View style={{ height: 12 }} />
          <Field label="Terms & conditions (optional)" value={b.terms} onChangeText={(t) => set({ terms: t })} multiline placeholder="e.g. Goods once sold will not be taken back." />
        </Card>
        <View style={{ padding: 12 }}>
          <Btn title={onboarding ? 'Start billing' : 'Save settings'} onPress={save} />
          {!onboarding ? (
            <Text style={[s.muted, { textAlign: 'center', marginTop: 16 }]}>
              Your data is stored only on this phone. GST Billing v1.0
            </Text>
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}
