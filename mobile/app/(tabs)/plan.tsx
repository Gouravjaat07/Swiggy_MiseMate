import React from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { CalendarDays, CheckCircle2 } from 'lucide-react-native';
import { ActionButton, Card, MutedText, Page, PageHeading, Price, SectionTitle } from '../../src/components/ui';
import { getMenuItem } from '../../src/repositories/demoRepository';
import { useDemo } from '../../src/providers/DemoProvider';
import { theme } from '../../src/theme';
import { formatInr } from '../../../src/domain/planner';

export default function PlanScreen() {
  const { meals, persona, planApproved, validation, generatePlan, toggleMealSkipped, approvePlan } = useDemo();
  const activeSpend = validation.totalWeeklyPaise;

  const handleGenerate = async () => {
    try {
      await generatePlan();
      Alert.alert('Plan refreshed', 'Meal suggestions were generated using MiseMate’s existing deterministic planning rules.');
    } catch (error) {
      Alert.alert('Could not generate plan', error instanceof Error ? error.message : 'Please try again.');
    }
  };
  const handleApprove = async () => {
    if (!validation.ok) {
      Alert.alert('Review plan first', validation.violations.map((violation) => violation.message).join('\n'));
      return;
    }
    await approvePlan();
    Alert.alert('Plan approved', 'Your meal plan is saved locally on this device.');
  };

  return (
    <Page>
      <PageHeading eyebrow="Plan ahead" title="Your weekly meals" detail="A flexible schedule shaped by your food profile and spending limits." />
      <Card style={styles.summary}>
        <View style={styles.summaryTop}>
          <View style={styles.summaryIcon}><CalendarDays size={21} color={theme.colors.orangeDark} /></View>
          <View style={styles.summaryText}>
            <Text style={styles.summaryTitle}>{planApproved ? 'Approved weekly plan' : 'Draft weekly plan'}</Text>
            <MutedText>{meals.filter((meal) => meal.status !== 'SKIPPED').length} meal slots · budget-aware suggestions</MutedText>
          </View>
        </View>
        <View style={styles.spendRow}>
          <View><Text style={styles.meta}>PLAN TOTAL</Text><Text style={styles.amount}>{formatInr(activeSpend)}</Text></View>
          <View><Text style={styles.meta}>REMAINING</Text><Text style={styles.amount}>{formatInr(persona.weeklyBudgetPaise - activeSpend)}</Text></View>
        </View>
        <ActionButton label="Generate a fresh plan" secondary onPress={() => void handleGenerate()} />
        <ActionButton label={planApproved ? 'Plan approved' : 'Approve this plan'} disabled={planApproved || !validation.ok} onPress={() => void handleApprove()} />
        {!validation.ok ? <Text style={styles.warning}>{validation.violations.length} validation issue(s) need attention before approval.</Text> : <View style={styles.valid}><CheckCircle2 size={14} color={theme.colors.green} /><Text style={styles.validText}>Preferences and limits checked</Text></View>}
      </Card>

      <SectionTitle action="Tap to skip or restore">Schedule</SectionTitle>
      {meals.map((meal) => {
        const item = getMenuItem(meal.menuItemId);
        const skipped = meal.status === 'SKIPPED';
        return (
          <Pressable key={meal.id} accessibilityRole="button" onPress={() => void toggleMealSkipped(meal.id)} style={[styles.mealRow, skipped && styles.skipped]}>
            <View style={styles.dayBlock}>
              <Text style={styles.day}>{meal.dayLabel}</Text>
              <Text style={styles.time}>{meal.targetTime}</Text>
            </View>
            <View style={styles.mealDetails}>
              <Text style={styles.mealName}>{item?.name ?? 'Menu item unavailable'}</Text>
              <Text style={styles.mealSub}>{meal.mealType} · {item?.restaurantName ?? '—'}</Text>
              <Text style={styles.toggleText}>{skipped ? 'Tap to restore meal' : 'Tap to skip this meal'}</Text>
            </View>
            {item ? <Price paise={item.pricePaise} /> : null}
          </Pressable>
        );
      })}
      {validation.violations.length > 0 ? (
        <Card style={styles.warningCard}>
          <Text style={styles.warningTitle}>Plan checks</Text>
          {validation.violations.slice(0, 3).map((violation, index) => <MutedText key={`${violation.code}-${index}`}>{violation.message}</MutedText>)}
        </Card>
      ) : null}
    </Page>
  );
}

const styles = StyleSheet.create({
  summary: { backgroundColor: '#FFFFFF' },
  summaryTop: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  summaryIcon: { width: 44, height: 44, borderRadius: 15, backgroundColor: '#FFF0E1', alignItems: 'center', justifyContent: 'center' },
  summaryText: { flex: 1, gap: 3 },
  summaryTitle: { color: theme.colors.ink, fontSize: 16, fontWeight: '900' },
  spendRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 11, borderTopWidth: 1, borderBottomWidth: 1, borderColor: theme.colors.border },
  meta: { color: theme.colors.muted, fontSize: 9, fontWeight: '800', letterSpacing: 0.6 },
  amount: { color: theme.colors.ink, fontSize: 15, fontWeight: '900', marginTop: 4 },
  valid: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  validText: { color: theme.colors.green, fontSize: 12, fontWeight: '700' },
  warning: { color: theme.colors.warning, fontSize: 12, lineHeight: 18 },
  mealRow: { minHeight: 76, flexDirection: 'row', gap: 11, alignItems: 'center', padding: 12, borderRadius: 16, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: theme.colors.border },
  skipped: { opacity: 0.52 },
  dayBlock: { width: 44, alignItems: 'center', gap: 4 },
  day: { color: theme.colors.ink, fontSize: 12, fontWeight: '900' },
  time: { color: theme.colors.muted, fontSize: 10 },
  mealDetails: { flex: 1, gap: 3 },
  mealName: { color: theme.colors.ink, fontSize: 12, lineHeight: 16, fontWeight: '800' },
  mealSub: { color: theme.colors.muted, fontSize: 10 },
  toggleText: { color: theme.colors.orangeDark, fontSize: 9, fontWeight: '700' },
  warningCard: { backgroundColor: theme.colors.warningSoft },
  warningTitle: { color: theme.colors.warning, fontWeight: '900' },
});
