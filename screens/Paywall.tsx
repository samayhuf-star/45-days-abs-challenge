import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import {
  PRIVACY_URL,
  TERMS_URL,
  ctaLabel,
  planDetail,
  purchaseDisclosure,
  purchaseSummary,
  type DisplayPlan,
} from '../lib/plans';
import {
  buy,
  fallbackPlans,
  loadPlans,
  manageSubscription,
  restore,
  type LivePlan,
} from '../lib/purchases';
import type { OnboardingColors } from './Onboarding';

type Props = {
  colors: OnboardingColors;
  isPro: boolean;
  onClose: () => void;
  onProChange: (isPro: boolean) => void;
};

export default function Paywall({ colors, isPro, onClose, onProChange }: Props) {
  const [plans, setPlans] = useState<LivePlan[]>(() => fallbackPlans());
  const [selected, setSelected] = useState<DisplayPlan['kind']>('yearly');
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    loadPlans()
      .then((next) => {
        if (!alive) return;
        setPlans(next);
      })
      .finally(() => {
        if (alive) setReady(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  const plan = plans.find((item) => item.kind === selected) ?? plans[2];
  const storeName = Platform.OS === 'android' ? 'Google Play' : 'Apple ID';

  const onBuy = async () => {
    if (busy || !ready) return;
    setBusy(true);
    const result = await buy(plan);
    setBusy(false);
    if (result === 'purchased') {
      onProChange(true);
      Alert.alert('Pro is active', `Your purchase is active on this ${storeName}.`, [
        { text: 'OK', onPress: onClose },
      ]);
      return;
    }
    if (result === 'cancelled') return;
    if (result === 'pending') {
      Alert.alert('Pending', 'This purchase is waiting for approval. Pro unlocks when it completes.');
      return;
    }
    if (result === 'unavailable') {
      Alert.alert('Store unavailable', 'The store could not be reached. Please try again in a moment.');
      return;
    }
    Alert.alert('Purchase failed', 'Nothing was charged. Please try again, or use Restore Purchases if you already paid.');
  };

  const onRestore = async () => {
    if (busy) return;
    setBusy(true);
    const result = await restore();
    setBusy(false);
    if (result === 'restored') {
      onProChange(true);
      Alert.alert('Restored', `Your Pro purchase is active on this ${storeName}.`, [
        { text: 'OK', onPress: onClose },
      ]);
      return;
    }
    if (result === 'unavailable') {
      Alert.alert('Store unavailable', 'The store could not be reached. Please try again in a moment.');
      return;
    }
    Alert.alert('No purchases found', `No Pro purchase was found for this ${storeName}.`);
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.bg }]}>
      <StatusBar style={colors.isDark ? 'light' : 'dark'} />
      <View style={styles.topBar}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Close"
          testID="close-paywall"
          onPress={onClose}
          style={styles.close}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Text style={[styles.closeText, { color: colors.text }]}>✕</Text>
        </TouchableOpacity>
      </View>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={[styles.title, { color: colors.text }]}>45 Days Abs Challenge Pro</Text>
        <Text style={[styles.subtitle, { color: colors.sub }]}>
          Form videos for every exercise and no ads. The 45-day plan, streak, and rest timer stay available without Pro.
        </Text>
        {isPro ? (
          <Text style={[styles.active, { color: colors.accent }]}>Pro is already active on this {storeName}.</Text>
        ) : null}

        <View style={styles.planList}>
          {plans.map((item) => {
            const on = item.kind === selected;
            return (
              <TouchableOpacity
                key={item.kind}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                onPress={() => setSelected(item.kind)}
                style={[
                  styles.plan,
                  { backgroundColor: colors.card, borderColor: on ? colors.accent : colors.border },
                ]}
              >
                <View style={styles.planTop}>
                  <Text style={[styles.planLabel, { color: colors.text }]}>{item.label}</Text>
                  <Text style={[styles.planPrice, { color: colors.text }]}>
                    {item.price}
                    <Text style={[styles.planPeriod, { color: colors.sub }]}>
                      {item.period ? `/${item.period}` : ''}
                    </Text>
                  </Text>
                </View>
                <Text style={[styles.planMeta, { color: colors.sub }]}>
                  {item.lengthLabel}
                  {item.kind === 'yearly' ? '  ·  Best value' : ''}
                </Text>
                <Text style={[styles.planDetail, { color: colors.text }]}>{planDetail(item)}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
        {!ready ? <ActivityIndicator color={colors.accent} style={styles.spinner} /> : null}
        <Text style={[styles.disclosure, { color: colors.sub }]}>{purchaseDisclosure(plan, storeName)}</Text>
      </ScrollView>

      <View style={[styles.footer, { borderTopColor: colors.border, backgroundColor: colors.bg }]}>
        <Text style={[styles.summary, { color: colors.sub }]}>{purchaseSummary(plan, storeName)}</Text>
        <TouchableOpacity
          accessibilityRole="button"
          style={[styles.cta, { backgroundColor: colors.accent }, (busy || !ready) && styles.ctaOff]}
          disabled={busy || !ready}
          onPress={onBuy}
        >
          <Text style={styles.ctaText}>{busy ? 'Please wait' : ctaLabel(plan)}</Text>
        </TouchableOpacity>
        {isPro ? (
          <TouchableOpacity accessibilityRole="button" style={styles.restore} onPress={manageSubscription}>
            <Text style={[styles.restoreText, { color: colors.accent }]}>Manage Subscription</Text>
          </TouchableOpacity>
        ) : null}
        <TouchableOpacity accessibilityRole="button" style={styles.restore} disabled={busy} onPress={onRestore}>
          <Text style={[styles.restoreText, { color: colors.accent }]}>Restore Purchases</Text>
        </TouchableOpacity>
        <View style={styles.links}>
          <TouchableOpacity accessibilityRole="link" onPress={() => Linking.openURL(PRIVACY_URL).catch(() => {})}>
            <Text style={[styles.link, { color: colors.accent }]}>Privacy Policy</Text>
          </TouchableOpacity>
          <Text style={[styles.sep, { color: colors.sub }]}>·</Text>
          <TouchableOpacity accessibilityRole="link" onPress={() => Linking.openURL(TERMS_URL).catch(() => {})}>
            <Text style={[styles.link, { color: colors.accent }]}>Terms</Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  topBar: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 12, paddingTop: 4 },
  close: { minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  closeText: { fontSize: 22, fontWeight: '700' },
  content: { paddingHorizontal: 20, paddingBottom: 16 },
  title: { fontSize: 28, fontWeight: '800', textAlign: 'center', marginTop: 4 },
  subtitle: { fontSize: 15, lineHeight: 21, textAlign: 'center', marginTop: 8, marginBottom: 16 },
  active: { textAlign: 'center', fontWeight: '700', marginBottom: 12 },
  planList: { gap: 10 },
  plan: { borderRadius: 16, borderWidth: 2, padding: 14 },
  planTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  planLabel: { fontSize: 17, fontWeight: '800' },
  planPrice: { fontSize: 17, fontWeight: '800' },
  planPeriod: { fontSize: 13, fontWeight: '600' },
  planMeta: { fontSize: 12, marginTop: 4, fontWeight: '600' },
  planDetail: { fontSize: 13, lineHeight: 18, marginTop: 6 },
  spinner: { marginTop: 12 },
  disclosure: { fontSize: 12, lineHeight: 17, marginTop: 16 },
  footer: { borderTopWidth: 1, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 10 },
  summary: { fontSize: 12, lineHeight: 17, marginBottom: 12 },
  cta: { minHeight: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  ctaOff: { opacity: 0.5 },
  ctaText: { color: '#fff', fontSize: 17, fontWeight: '700' },
  restore: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  restoreText: { fontSize: 16, fontWeight: '700' },
  links: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, marginTop: 2 },
  link: { fontSize: 14, fontWeight: '600', paddingVertical: 8 },
  sep: { fontSize: 14 },
});
