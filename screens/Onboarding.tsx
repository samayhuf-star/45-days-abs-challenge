import { useState } from 'react';
import {
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { StatusBar } from 'expo-status-bar';
import { ONBOARDING_ANSWERS_KEY } from '../lib/plans';
import { requestPushPermission } from '../lib/onesignal';

export type OnboardingColors = {
  bg: string;
  card: string;
  text: string;
  sub: string;
  border: string;
  accent: string;
  isDark: boolean;
};

type Choice = { key: string; options: string[] };
type Step = { title: string; body: string; choice?: Choice; reminders?: boolean };

const STEPS: Step[] = [
  {
    title: '45 Days Abs Challenge',
    body: 'A progressive core plan in four phases. Form first, then volume, then density. Progress stays on this device. No account needed.',
  },
  {
    title: 'What do you want from this plan?',
    body: 'This stays on your phone. The 45-day plan itself does not change.',
    choice: {
      key: 'goal',
      options: ['Build a training habit', 'Get stronger', 'Follow a clear daily plan', 'Stay consistent'],
    },
  },
  {
    title: 'How experienced are you?',
    body: 'Start where you are. Each phase adds a little more work.',
    choice: {
      key: 'level',
      options: ['New to core training', 'Some experience', 'Train regularly'],
    },
  },
  {
    title: 'How long can you train?',
    body: 'Sessions are short. Pick the window that fits a normal day.',
    choice: {
      key: 'minutes',
      options: ['About 10 minutes', 'About 15 minutes', '20 minutes or more'],
    },
  },
  {
    title: 'Training reminders',
    body: 'Get a nudge on training days. You can skip this. Reminders stay off until you turn them on.',
    reminders: true,
  },
];

type Props = {
  colors: OnboardingColors;
  onDone: () => void | Promise<void>;
};

export default function Onboarding({ colors, onDone }: Props) {
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const step = STEPS[index];
  const picked = step.choice ? answers[step.choice.key] : undefined;
  const canContinue = !step.choice || !!picked;

  const select = (option: string) => {
    if (!step.choice) return;
    setAnswers((prev) => ({ ...prev, [step.choice!.key]: option }));
  };

  const finish = async (reminders: boolean) => {
    if (busy) return;
    setBusy(true);
    try {
      await AsyncStorage.setItem(
        ONBOARDING_ANSWERS_KEY,
        JSON.stringify({ ...answers, reminders: reminders ? 'yes' : 'no' }),
      );
    } catch {
      // Answers are optional. Onboarding can still finish.
    }
    if (reminders) await requestPushPermission();
    await onDone();
    setBusy(false);
  };

  const next = () => {
    if (!canContinue || busy) return;
    if (index < STEPS.length - 1) setIndex(index + 1);
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.bg }]}>
      <StatusBar style={colors.isDark ? 'light' : 'dark'} />
      <View style={styles.progress} accessibilityRole="progressbar">
        {STEPS.map((_, i) => (
          <View
            key={i}
            style={[styles.dot, { backgroundColor: colors.border }, i <= index && { backgroundColor: colors.accent }]}
          />
        ))}
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={[styles.stepLabel, { color: colors.sub }]}>
          {index + 1} of {STEPS.length}
        </Text>
        <Text style={[styles.title, { color: colors.text }]}>{step.title}</Text>
        <Text style={[styles.body, { color: colors.sub }]}>{step.body}</Text>
        {step.choice?.options.map((option) => {
          const on = picked === option;
          return (
            <TouchableOpacity
              key={option}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              style={[
                styles.option,
                { backgroundColor: colors.card, borderColor: on ? colors.accent : colors.border },
              ]}
              onPress={() => select(option)}
            >
              <Text style={[styles.optionText, { color: colors.text }, on && { color: colors.accent, fontWeight: '700' }]}>
                {option}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
      <View style={styles.footer}>
        {step.reminders ? (
          <>
            <TouchableOpacity
              accessibilityRole="button"
              style={[styles.cta, { backgroundColor: colors.accent }, busy && styles.ctaOff]}
              disabled={busy}
              onPress={() => finish(true)}
            >
              <Text style={styles.ctaText}>Turn on reminders</Text>
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityRole="button"
              style={styles.secondary}
              disabled={busy}
              onPress={() => finish(false)}
            >
              <Text style={[styles.secondaryText, { color: colors.sub }]}>Not now</Text>
            </TouchableOpacity>
          </>
        ) : (
          <TouchableOpacity
            accessibilityRole="button"
            style={[styles.cta, { backgroundColor: colors.accent }, (!canContinue || busy) && styles.ctaOff]}
            disabled={!canContinue || busy}
            onPress={next}
          >
            <Text style={styles.ctaText}>{index === 0 ? 'Get started' : 'Continue'}</Text>
          </TouchableOpacity>
        )}
        {index > 0 ? (
          <TouchableOpacity
            accessibilityRole="button"
            style={styles.secondary}
            disabled={busy}
            onPress={() => setIndex(index - 1)}
          >
            <Text style={[styles.secondaryText, { color: colors.sub }]}>Back</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  progress: { flexDirection: 'row', gap: 6, paddingHorizontal: 20, paddingTop: 12 },
  dot: { flex: 1, height: 4, borderRadius: 2 },
  content: { padding: 24, paddingTop: 28, paddingBottom: 12 },
  stepLabel: { fontSize: 13, fontWeight: '600', marginBottom: 8 },
  title: { fontSize: 28, fontWeight: '800', lineHeight: 34 },
  body: { fontSize: 16, lineHeight: 23, marginTop: 12, marginBottom: 22 },
  option: {
    minHeight: 52,
    borderRadius: 14,
    borderWidth: 2,
    justifyContent: 'center',
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  optionText: { fontSize: 16 },
  footer: { paddingHorizontal: 20, paddingBottom: 16 },
  cta: { minHeight: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  ctaOff: { opacity: 0.4 },
  ctaText: { color: '#fff', fontSize: 17, fontWeight: '700' },
  secondary: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  secondaryText: { fontSize: 16, fontWeight: '600' },
});
