import React, { ReactNode, useState } from 'react';
import {
  FlatList,
  KeyboardTypeOptions,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  ViewStyle,
} from 'react-native';

export const C = {
  primary: '#2563eb',
  primaryDark: '#1e40af',
  primaryLight: '#dbeafe',
  bg: '#f4f6f8',
  card: '#ffffff',
  text: '#111827',
  muted: '#6b7280',
  border: '#e5e7eb',
  danger: '#dc2626',
  success: '#15803d',
  warning: '#b45309',
};

export function Header({
  title,
  onBack,
  right,
}: {
  title: string;
  onBack?: () => void;
  right?: ReactNode;
}) {
  return (
    <View style={s.header}>
      {onBack ? (
        <Pressable onPress={onBack} hitSlop={12} style={s.back}>
          <Text style={s.backText}>‹</Text>
        </Pressable>
      ) : null}
      <Text style={s.headerTitle} numberOfLines={1}>
        {title}
      </Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>{right}</View>
    </View>
  );
}

export function Btn({
  title,
  onPress,
  kind = 'primary',
  style,
  disabled,
  small,
}: {
  title: string;
  onPress: () => void;
  kind?: 'primary' | 'outline' | 'danger' | 'ghost';
  style?: ViewStyle;
  disabled?: boolean;
  small?: boolean;
}) {
  const bg =
    kind === 'primary' ? C.primary : kind === 'danger' ? C.danger : 'transparent';
  const color = kind === 'primary' || kind === 'danger' ? '#fff' : C.primary;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        s.btn,
        small && s.btnSmall,
        { backgroundColor: bg, opacity: disabled ? 0.5 : pressed ? 0.8 : 1 },
        kind === 'outline' && { borderWidth: 1.5, borderColor: C.primary },
        style,
      ]}
    >
      <Text style={[s.btnText, small && { fontSize: 13 }, { color }]}>{title}</Text>
    </Pressable>
  );
}

export function Field({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType,
  multiline,
  autoCapitalize,
  error,
  maxLength,
}: {
  label: string;
  value: string;
  onChangeText: (t: string) => void;
  placeholder?: string;
  keyboardType?: KeyboardTypeOptions;
  multiline?: boolean;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  error?: string;
  maxLength?: number;
}) {
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={s.label}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#9ca3af"
        keyboardType={keyboardType}
        multiline={multiline}
        autoCapitalize={autoCapitalize}
        maxLength={maxLength}
        style={[s.input, multiline && { minHeight: 70, textAlignVertical: 'top' }, error ? { borderColor: C.danger } : null]}
      />
      {error ? <Text style={s.error}>{error}</Text> : null}
    </View>
  );
}

export function Card({ children, style, onPress }: { children: ReactNode; style?: ViewStyle; onPress?: () => void }) {
  if (onPress) {
    return (
      <Pressable onPress={onPress} style={({ pressed }) => [s.card, style, pressed && { opacity: 0.85 }]}>
        {children}
      </Pressable>
    );
  }
  return <View style={[s.card, style]}>{children}</View>;
}

export function Badge({ text, color }: { text: string; color: string }) {
  return (
    <View style={[s.badge, { backgroundColor: color + '1A', borderColor: color }]}>
      <Text style={[s.badgeText, { color }]}>{text}</Text>
    </View>
  );
}

export function Empty({ text }: { text: string }) {
  return (
    <View style={{ padding: 32, alignItems: 'center' }}>
      <Text style={{ color: C.muted, textAlign: 'center', fontSize: 15 }}>{text}</Text>
    </View>
  );
}

export function Search({ value, onChangeText, placeholder }: { value: string; onChangeText: (t: string) => void; placeholder: string }) {
  return (
    <TextInput
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor="#9ca3af"
      style={[s.input, { margin: 12, marginBottom: 4, backgroundColor: '#fff' }]}
    />
  );
}

/** A tap-to-open list picker shown as a bottom sheet. */
export function Picker<T>({
  label,
  valueLabel,
  options,
  getLabel,
  onSelect,
  placeholder = 'Select',
}: {
  label: string;
  valueLabel: string;
  options: T[];
  getLabel: (o: T) => string;
  onSelect: (o: T) => void;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={s.label}>{label}</Text>
      <Pressable style={s.input} onPress={() => setOpen(true)}>
        <Text style={{ color: valueLabel ? C.text : '#9ca3af', fontSize: 15 }}>{valueLabel || placeholder}</Text>
      </Pressable>
      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <Pressable style={s.overlay} onPress={() => setOpen(false)}>
          <View style={s.sheet}>
            <Text style={s.sheetTitle}>{label}</Text>
            <FlatList
              data={options}
              keyExtractor={(_, i) => String(i)}
              renderItem={({ item }) => (
                <Pressable
                  style={s.option}
                  onPress={() => {
                    onSelect(item);
                    setOpen(false);
                  }}
                >
                  <Text style={{ fontSize: 15, color: C.text }}>{getLabel(item)}</Text>
                </Pressable>
              )}
            />
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

export function Row({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 10 }, style]}>{children}</View>;
}

export function Fab({ onPress, label = '+' }: { onPress: () => void; label?: string }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.fab, pressed && { opacity: 0.85 }]}>
      <Text style={s.fabText}>{label}</Text>
    </Pressable>
  );
}

export const s = StyleSheet.create({
  header: {
    height: 56,
    backgroundColor: C.primary,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    gap: 8,
  },
  back: { paddingRight: 6 },
  backText: { color: '#fff', fontSize: 32, lineHeight: 34 },
  headerTitle: { flex: 1, color: '#fff', fontSize: 19, fontWeight: '700' },
  btn: { paddingVertical: 13, paddingHorizontal: 18, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  btnSmall: { paddingVertical: 8, paddingHorizontal: 12 },
  btnText: { fontSize: 15, fontWeight: '700' },
  label: { fontSize: 13, color: C.muted, marginBottom: 5, fontWeight: '600' },
  input: {
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 15,
    color: C.text,
    backgroundColor: '#fff',
  },
  error: { color: C.danger, fontSize: 12, marginTop: 4 },
  card: {
    backgroundColor: C.card,
    borderRadius: 12,
    padding: 14,
    marginHorizontal: 12,
    marginTop: 10,
    borderWidth: 1,
    borderColor: C.border,
  },
  badge: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  badgeText: { fontSize: 11, fontWeight: '700' },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: '#fff', borderTopLeftRadius: 18, borderTopRightRadius: 18, maxHeight: '70%', paddingBottom: 24 },
  sheetTitle: { fontSize: 16, fontWeight: '700', padding: 16, color: C.text },
  option: { paddingVertical: 14, paddingHorizontal: 16, borderTopWidth: 1, borderTopColor: C.border },
  fab: {
    position: 'absolute',
    right: 18,
    bottom: 18,
    backgroundColor: C.primary,
    borderRadius: 28,
    minWidth: 56,
    height: 56,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
  },
  fabText: { color: '#fff', fontSize: 24, fontWeight: '700' },
  h2: { fontSize: 16, fontWeight: '700', color: C.text },
  muted: { color: C.muted, fontSize: 13 },
  amount: { fontSize: 16, fontWeight: '700', color: C.text },
});
