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
import { requestLocalPermission, saveTrainHour, trainHourFromAnswer } from '../lib/notifications';
import { requestPushPermission } from '../lib/onesignal';
import { levelFactor, nameError } from '../lib/personalize';
import { TextInput } from 'react-native';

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
type Step = { title: string; body: string; choice?: Choice; reminders?: boolean; nameInput?: boolean; summary?: boolean };

// 10 screens: welcome, 7 questions, reminders, your plan. The paywall follows.
const STEPS: Step[] = [
  {
    title: '45 Days Abs Challenge',
    body: 'A progressive core plan in four phases: form first, then volume, then density. Answer a few questions and we set the plan to fit you.',
  },
  { title: 'What should we call you?', body: 'Your first name stays on this phone.', nameInput: true },
  {
    title: 'What do you want from this plan?',
    body: 'We show this on your plan so you remember why you started.',
    choice: { key: 'goal', options: ['A stronger core', 'A flatter stomach', 'Better posture', 'A daily habit'] },
  },
  {
    title: 'How experienced are you?',
    body: 'This sets your reps and hold times. Beginners start lighter.',
    choice: { key: 'level', options: ['New to core training', 'Some experience', 'Train regularly'] },
  },
  {
    title: 'How long can you train?',
    body: 'Most days take 12 to 20 minutes.',
    choice: { key: 'minutes', options: ['About 10 minutes', 'About 15 minutes', '20 minutes or more'] },
  },
  {
    title: 'Which area matters most?',
    body: 'We point out the moves that train it each day.',
    choice: { key: 'focus', options: ['Lower abs', 'Obliques', 'Whole core', 'Lower back support'] },
  },
  {
    title: 'Any lower-back discomfort?',
    body: 'If yes, we swap leg raises for back-friendly dead bugs.',
    choice: { key: 'backPain', options: ['Yes', 'No'] },
  },
  {
    title: 'When do you like to train?',
    body: 'Tap a time. Reminders, if you turn them on, come then.',
    choice: { key: 'trainTime', options: ['Morning (7 AM)', 'Midday (12 PM)', 'Evening (6 PM)', 'Night (9 PM)'] },
  },
  {
    title: 'Training reminders',
    body: 'Get a nudge at your training time. You can change this any time in Settings.',
    reminders: true,
  },
  { title: 'Your plan is ready', body: 'Here is what we set up from your answers.', summary: true },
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
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);

  const select = (option: string) => {
    if (!step.choice) return;
    setAnswers((prev) => ({ ...prev, [step.choice!.key]: option }));
    setError(null);
  };

  const finish = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await saveTrainHour(trainHourFromAnswer(answers.trainTime));
      await AsyncStorage.setItem(ONBOARDING_ANSWERS_KEY, JSON.stringify({ ...answers, name: name.trim() }));
    } catch {
      // Answers are optional. Onboarding can still finish.
    }
    await onDone();
    setBusy(false);
  };

  const setReminders = async (on: boolean) => {
    if (busy) return;
    setAnswers((prev) => ({ ...prev, reminders: on ? 'yes' : 'no' }));
    if (on) {
      await requestLocalPermission();
      await requestPushPermission();
    }
    setIndex(index + 1);
  };

  // Every question must be answered; a missing or invalid answer shows a red error.
  const next = () => {
    if (busy) return;
    const problem = step.nameInput ? nameError(name) : step.choice && !picked ? 'Pick one option to continue.' : null;
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    if (step.summary) finish();
    else if (index < STEPS.length - 1) setIndex(index + 1);
  };

  const first = name.trim();
  const factor = levelFactor(answers.level);
  const summary: [string, string][] = [
    ['Name', first || '-'],
    ['Goal', answers.goal ?? '-'],
    ['Reps and holds', factor < 1 ? 'Lighter start (about 25% less)' : factor > 1 ? 'Harder (about 20% more)' : 'Standard'],
    ['Focus', answers.focus ?? '-'],
    ['Lower back', answers.backPain === 'Yes' ? 'Leg raises swapped for dead bugs' : 'Full plan'],
    ['Training time', answers.trainTime ?? '-'],
    ['Reminders', answers.reminders === 'yes' ? 'On' : 'Off'],
  ];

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
        <Text style={[styles.title, { color: colors.text }]}>
          {step.summary && first ? `${first}, your plan is ready` : step.title}
        </Text>
        <Text style={[styles.body, { color: colors.sub }]}>{step.body}</Text>
        {step.nameInput ? (
          <TextInput
            value={name}
            onChangeText={(t) => {
              setName(t.slice(0, 30));
              setError(null);
            }}
            placeholder="First name"
            placeholderTextColor={colors.sub}
            autoCapitalize="words"
            autoCorrect={false}
            returnKeyType="done"
            onSubmitEditing={next}
            accessibilityLabel="First name"
            testID="onboarding-name"
            style={[styles.input, { backgroundColor: colors.card, color: colors.text, borderColor: error ? '#EF4444' : colors.border }]}
          />
        ) : null}
        {step.summary
          ? summary.map(([k, v]) => (
              <View key={k} style={[styles.sumRow, { borderColor: colors.border }]}>
                <Text style={[styles.sumKey, { color: colors.sub }]}>{k}</Text>
                <Text style={[styles.sumVal, { color: colors.text }]}>{v}</Text>
              </View>
            ))
          : null}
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
        {error ? (
          <Text accessibilityRole="alert" testID="onboarding-error" style={styles.error}>
            {error}
          </Text>
        ) : null}
      </ScrollView>
      <View style={styles.footer}>
        {step.reminders ? (
          <>
            <TouchableOpacity
              accessibilityRole="button"
              style={[styles.cta, { backgroundColor: colors.accent }, busy && styles.ctaOff]}
              disabled={busy}
              onPress={() => setReminders(true)}
            >
              <Text style={styles.ctaText}>Turn on reminders</Text>
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityRole="button"
              style={styles.secondary}
              disabled={busy}
              onPress={() => setReminders(false)}
            >
              <Text style={[styles.secondaryText, { color: colors.sub }]}>Not now</Text>
            </TouchableOpacity>
          </>
        ) : (
          <TouchableOpacity
            accessibilityRole="button"
            style={[styles.cta, { backgroundColor: colors.accent }, busy && styles.ctaOff]}
            disabled={busy}
            onPress={next}
            testID="onboarding-next"
          >
            <Text style={styles.ctaText}>{index === 0 ? 'Get started' : step.summary ? 'Start my plan' : 'Continue'}</Text>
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
  input: { minHeight: 54, borderRadius: 14, borderWidth: 2, paddingHorizontal: 16, fontSize: 18 },
  error: { color: '#EF4444', fontSize: 15, fontWeight: '700', marginTop: 12 },
  sumRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 12, borderBottomWidth: 1 },
  sumKey: { fontSize: 15 },
  sumVal: { fontSize: 15, fontWeight: '700', flexShrink: 1, textAlign: 'right', marginLeft: 12 },
  footer: { paddingHorizontal: 20, paddingBottom: 16 },
  cta: { minHeight: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  ctaOff: { opacity: 0.4 },
  ctaText: { color: '#fff', fontSize: 17, fontWeight: '700' },
  secondary: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  secondaryText: { fontSize: 16, fontWeight: '600' },
});
