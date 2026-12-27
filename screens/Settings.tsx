import { useEffect, useState } from 'react';
import { Alert, Linking, SafeAreaView, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { PRIVACY_URL, TERMS_URL } from '../lib/plans';
import { hasLifetime, manageSubscription, restore, showPaywall } from '../lib/purchases';
import { notificationsEnabled, setNotificationsEnabled } from '../lib/notifications';
import type { OnboardingColors } from './Onboarding';

const SUPPORT = 'mailto:samayhuf@gmail.com?subject=45%20Days%20Abs%20Challenge%20support';

type Row = { label: string; sub?: string; onPress: () => void };

export default function Settings({ colors, isPro, onProChange, onBack }: {
  colors: OnboardingColors; isPro: boolean; onProChange: (pro: boolean) => void; onBack: () => void;
}) {
  const [lifetime, setLifetime] = useState(false);
  const [reminders, setReminders] = useState(true);
  useEffect(() => { notificationsEnabled().then(setReminders); }, []);
  useEffect(() => { if (isPro) hasLifetime().then(setLifetime); }, [isPro]);
  const rows: Row[] = [
    ...(isPro
      ? lifetime
        ? []
        : [
            { label: 'Change plan or get Lifetime', sub: 'Switch plans or pay once for life', onPress: async () => onProChange(await showPaywall('settings')) },
            { label: 'Manage subscription', onPress: () => manageSubscription() },
          ]
      : [{ label: 'Go Pro', sub: 'Weekly, monthly, yearly (7-day trial) or lifetime', onPress: async () => onProChange(await showPaywall('settings')) }]),
    {
      label: 'Restore purchases',
      onPress: async () => {
        const r = await restore();
        if (r === 'restored') onProChange(true);
        Alert.alert('Restore', r === 'restored' ? 'Pro restored.' : r === 'none' ? 'No previous purchase found.' : 'The App Store is not available right now.');
      },
    },
    {
      label: `Daily notifications: ${reminders ? 'On' : 'Off'}`,
      sub: '3 helpful reminders a day. Tap to turn them ' + (reminders ? 'off' : 'on'),
      onPress: async () => {
        const next = !reminders;
        const ok = await setNotificationsEnabled(next);
        if (next && !ok) {
          Alert.alert('Notifications are off', 'Allow notifications for this app in iOS Settings to get reminders.');
          setReminders(false);
          return;
        }
        setReminders(next);
      },
    },
    { label: 'Privacy Policy', onPress: () => Linking.openURL(PRIVACY_URL) },
    { label: 'Terms of Use', onPress: () => Linking.openURL(TERMS_URL) },
    { label: 'Contact support', onPress: () => Linking.openURL(SUPPORT) },
  ];
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ padding: 20 }}>
        <TouchableOpacity onPress={onBack} accessibilityRole="button" testID="settings-back">
          <Text style={{ color: colors.accent, fontWeight: '700', fontSize: 16 }}>‹ Back</Text>
        </TouchableOpacity>
        <Text style={[s.h, { color: colors.text }]}>Settings</Text>
        <View style={[s.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={{ color: colors.accent, fontWeight: '800' }}>{isPro ? (lifetime ? 'Pro · Lifetime' : 'Pro') : 'Free'}</Text>
        </View>
        <View style={[s.card, { backgroundColor: colors.card, borderColor: colors.border, padding: 0 }]}>
          {rows.map((r, i) => (
            <TouchableOpacity key={r.label} onPress={r.onPress} accessibilityRole="button" style={[s.row, i > 0 && { borderTopWidth: 1, borderTopColor: colors.border }]}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.text, fontSize: 16, fontWeight: '700' }}>{r.label}</Text>
                {r.sub ? <Text style={{ color: colors.sub, fontSize: 13, marginTop: 2 }}>{r.sub}</Text> : null}
              </View>
              <Text style={{ color: colors.sub, fontSize: 18 }}>›</Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
const s = StyleSheet.create({
  h: { fontSize: 30, fontWeight: '800', marginTop: 12, marginBottom: 16 },
  card: { borderRadius: 14, borderWidth: 1, padding: 16, marginBottom: 16 },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14 },
});
