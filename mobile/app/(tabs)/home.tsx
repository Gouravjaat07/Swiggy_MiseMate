import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { ArrowRight, Bell, ShoppingBag, Settings2 } from 'lucide-react-native';
import { Card, MutedText, Page, PageHeading, Price, SectionTitle } from '../../src/components/ui';
import { BrandMark } from '../../src/components/BrandMark';
import { useDemo } from '../../src/providers/DemoProvider';
import { theme } from '../../src/theme';
import { getMenuItem } from '../../src/repositories/demoRepository';
import { formatInr } from '../../../src/domain/planner';

export default function HomeScreen() {
  const { persona, meals, cart, planApproved, orders } = useDemo();
  const nextMeal = meals.find((meal) => meal.status === 'PLANNED');
  const mealItem = nextMeal ? getMenuItem(nextMeal.menuItemId) : undefined;
  const plannedSpend = meals.reduce((sum, meal) => {
    if (meal.status === 'SKIPPED' || meal.status === 'CANCELLED' || meal.outcome === 'FOLLOWED_MESS') return sum;
    return sum + (getMenuItem(meal.menuItemId)?.pricePaise ?? 0);
  }, 0);
  const cartCount = cart.reduce((sum, line) => sum + line.quantity, 0);

  return (
    <Page>
      <View style={styles.top}>
        <View style={styles.brand}>
          <BrandMark size={40} />
          <View>
            <Text style={styles.brandName}>MiseMate</Text>
            <Text style={styles.campus}>{persona.campusName}</Text>
          </View>
        </View>
        <View style={styles.topActions}>
          <Pressable accessibilityLabel="Open cart" onPress={() => router.push('/cart')} style={styles.iconButton}>
            <ShoppingBag size={20} color={theme.colors.ink} />
            {cartCount > 0 ? <View style={styles.count}><Text style={styles.countText}>{cartCount}</Text></View> : null}
          </Pressable>
          <Pressable accessibilityLabel="Settings" onPress={() => router.push('/settings')} style={styles.iconButton}>
            <Settings2 size={20} color={theme.colors.ink} />
          </Pressable>
          <Pressable accessibilityLabel="Notifications" onPress={() => router.push('/settings')} style={styles.iconButton}>
            <Bell size={19} color={theme.colors.ink} />
          </Pressable>
        </View>
      </View>

      <PageHeading eyebrow="Your campus food companion" title={`Good day, ${persona.name}`} detail="Your meals, budget and campus picks in one place." />

      <Card style={styles.hero}>
        <Text style={styles.heroTag}>YOUR WEEK, MADE EASIER</Text>
        <Text style={styles.heroTitle}>{planApproved ? 'Your meal plan is ready.' : 'Make room for better meal days.'}</Text>
        <Text style={styles.heroDetail}>{planApproved ? 'Your approved schedule is saved on this device.' : 'Build a practical plan around your food preferences and budget.'}</Text>
        <Pressable onPress={() => router.push('/(tabs)/plan')} style={styles.heroLink}>
          <Text style={styles.heroLinkText}>{planApproved ? 'View your plan' : 'Create a weekly plan'}</Text>
          <ArrowRight size={16} color="#FFFFFF" />
        </Pressable>
      </Card>

      <View style={styles.metrics}>
        <Card style={styles.metricCard}>
          <Text style={styles.metricLabel}>WEEKLY BUDGET</Text>
          <Text style={styles.metricValue}>{formatInr(persona.weeklyBudgetPaise)}</Text>
          <MutedText>Set for your week</MutedText>
        </Card>
        <Card style={styles.metricCard}>
          <Text style={styles.metricLabel}>PLANNED SPEND</Text>
          <Text style={styles.metricValue}>{formatInr(plannedSpend)}</Text>
          <MutedText>Before any changes</MutedText>
        </Card>
      </View>

      <SectionTitle action={`${orders.length} saved`}>Your next meal</SectionTitle>
      <Card>
        {mealItem ? (
          <>
            <View style={styles.mealRow}>
              <View style={styles.foodMark}><Text style={styles.foodEmoji}>🍲</Text></View>
              <View style={styles.mealText}>
                <Text style={styles.mealName}>{mealItem.name}</Text>
                <MutedText>{mealItem.restaurantName} · {nextMeal?.mealType.toLowerCase()}</MutedText>
              </View>
              <Price paise={mealItem.pricePaise} />
            </View>
            <Text style={styles.mealMeta}>Planned for {nextMeal?.dayLabel} at {nextMeal?.targetTime}</Text>
          </>
        ) : <MutedText>No upcoming meal is scheduled yet.</MutedText>}
      </Card>

      <SectionTitle>Quick picks</SectionTitle>
      <View style={styles.quickLinks}>
        <QuickLink title="Explore food" detail="Browse campus favourites" onPress={() => router.push('/(tabs)/discover')} />
        <QuickLink title="Track your orders" detail="See demo order updates" onPress={() => router.push('/(tabs)/orders')} />
      </View>
      <Text style={styles.demoNotice}>DEMO MODE · Local data · No real orders or payments</Text>
    </Page>
  );
}

function QuickLink({ title, detail, onPress }: { title: string; detail: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.quickLink}>
      <Text style={styles.quickTitle}>{title}</Text>
      <Text style={styles.quickDetail}>{detail}</Text>
      <ArrowRight size={17} color={theme.colors.orangeDark} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 2 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brandName: { color: theme.colors.ink, fontSize: 16, fontWeight: '900' },
  campus: { color: theme.colors.muted, fontSize: 11 },
  topActions: { flexDirection: 'row', gap: 3 },
  iconButton: { width: 38, height: 38, borderRadius: 13, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', position: 'relative' },
  count: { position: 'absolute', top: -3, right: -3, minWidth: 17, height: 17, borderRadius: 9, backgroundColor: theme.colors.orange, alignItems: 'center', justifyContent: 'center' },
  countText: { color: '#FFFFFF', fontSize: 10, fontWeight: '800' },
  hero: { backgroundColor: theme.colors.navy, borderColor: theme.colors.navy, padding: 20 },
  heroTag: { color: '#FFD4B0', fontSize: 10, letterSpacing: 1.1, fontWeight: '900' },
  heroTitle: { color: '#FFFFFF', fontSize: 22, lineHeight: 28, fontWeight: '900', maxWidth: 270 },
  heroDetail: { color: '#D9DCE4', fontSize: 13, lineHeight: 19 },
  heroLink: { flexDirection: 'row', gap: 8, alignItems: 'center', alignSelf: 'flex-start', marginTop: 2, paddingVertical: 8 },
  heroLinkText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
  metrics: { flexDirection: 'row', gap: 10 },
  metricCard: { flex: 1, padding: 14 },
  metricLabel: { color: theme.colors.muted, fontSize: 10, fontWeight: '800' },
  metricValue: { color: theme.colors.ink, fontSize: 20, fontWeight: '900' },
  mealRow: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  foodMark: { width: 48, height: 48, borderRadius: 16, backgroundColor: '#FFF0E1', alignItems: 'center', justifyContent: 'center' },
  foodEmoji: { fontSize: 24 },
  mealText: { flex: 1, gap: 2 },
  mealName: { color: theme.colors.ink, fontSize: 14, fontWeight: '800' },
  mealMeta: { color: theme.colors.muted, fontSize: 12, marginLeft: 59 },
  quickLinks: { gap: 10 },
  quickLink: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: theme.colors.border, borderRadius: 17, minHeight: 70, paddingHorizontal: 15, paddingVertical: 12, justifyContent: 'center' },
  quickTitle: { color: theme.colors.ink, fontSize: 14, fontWeight: '800' },
  quickDetail: { color: theme.colors.muted, fontSize: 12, marginTop: 3 },
  demoNotice: { color: theme.colors.green, fontWeight: '800', fontSize: 10, letterSpacing: 0.4, textAlign: 'center' },
});
