import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Card, MutedText, Page, PageHeading, SectionTitle } from '../../src/components/ui';
import { computeDiversityMetrics, generateNutritionRecommendations } from '../../../src/domain/nutrition';
import { useDemo } from '../../src/providers/DemoProvider';
import { theme } from '../../src/theme';

export default function InsightsScreen() {
  const { history, catalog, persona } = useDemo();
  const metrics = computeDiversityMetrics(history, catalog);
  const recommendations = generateNutritionRecommendations(history, catalog, persona);
  return (
    <Page>
      <PageHeading eyebrow="Patterns, not prescriptions" title="Food insights" detail="A snapshot from recorded demo meals. Nutrition values may be estimated or incomplete." />
      <Card style={styles.coverageCard}>
        <Text style={styles.coverageTitle}>Data coverage</Text>
        <Text style={styles.coverageValue}>{Math.round(metrics.macroCoverage * 100)}%</Text>
        <MutedText>{metrics.totalMeals} recorded meals · curated demo values, not medical advice.</MutedText>
        <View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${Math.min(100, metrics.macroCoverage * 100)}%` }]} /></View>
      </Card>
      {metrics.hasEnoughMacroData ? (
        <>
          <SectionTitle>Average per recorded day</SectionTitle>
          <View style={styles.grid}>
            <Metric label="Energy" value={metrics.avgDailyEnergyKcal === null ? '—' : `${metrics.avgDailyEnergyKcal} kcal`} />
            <Metric label="Protein" value={metrics.avgDailyProteinG === null ? '—' : `${metrics.avgDailyProteinG} g`} />
            <Metric label="Carbs" value={metrics.avgDailyCarbG === null ? '—' : `${metrics.avgDailyCarbG} g`} />
            <Metric label="Fat" value={metrics.avgDailyFatG === null ? '—' : `${metrics.avgDailyFatG} g`} />
          </View>
        </>
      ) : (
        <Card><Text style={styles.insightTitle}>Not enough verified nutrition data</Text><MutedText>Macro coverage is below MiseMate’s 60% reporting threshold, so average totals are hidden.</MutedText></Card>
      )}
      <SectionTitle>Meal variety</SectionTitle>
      <Card style={styles.varietyCard}>
        <MetricRow label="Meals logged" value={String(metrics.totalMeals)} />
        <MetricRow label="Dish repeat rate" value={`${Math.round(metrics.dishRepeatRate * 100)}%`} />
        <MetricRow label="Food-group diversity" value={`${metrics.foodGroupDiversityScore}/100`} />
        <MetricRow label="Fried-food share" value={`${Math.round(metrics.friedShare * 100)}%`} />
        <MetricRow label="Cuisine variety" value={`${Math.round(metrics.cuisineEntropy * 100)}%`} />
      </Card>
      <SectionTitle>Suggestions</SectionTitle>
      {recommendations.length ? recommendations.map((recommendation) => (
        <Card key={recommendation.id}>
          <Text style={styles.insightTitle}>{recommendation.headline}</Text>
          <MutedText>{recommendation.explanation}</MutedText>
        </Card>
      )) : <Card><Text style={styles.insightTitle}>Build a little history</Text><MutedText>As you log meals, MiseMate can surface food-pattern suggestions based on your recorded choices.</MutedText></Card>}
      <Text style={styles.disclaimer}>Nutrition values are illustrative demo data. They are not verified medical or dietary guidance.</Text>
    </Page>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return <Card style={styles.metric}><Text style={styles.metricLabel}>{label}</Text><Text style={styles.metricValue}>{value}</Text></Card>;
}

function MetricRow({ label, value }: { label: string; value: string }) {
  return <View style={styles.metricRow}><Text style={styles.metricRowLabel}>{label}</Text><Text style={styles.metricRowValue}>{value}</Text></View>;
}

const styles = StyleSheet.create({
  coverageCard: { backgroundColor: theme.colors.navy, borderColor: theme.colors.navy },
  coverageTitle: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
  coverageValue: { color: '#FFFFFF', fontSize: 34, fontWeight: '900' },
  progressTrack: { height: 7, backgroundColor: '#49516D', borderRadius: 5, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: '#FF9B4A', borderRadius: 5 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  metric: { width: '48%', flexGrow: 1, padding: 14, gap: 6 },
  metricLabel: { color: theme.colors.muted, fontSize: 11, fontWeight: '700' },
  metricValue: { color: theme.colors.ink, fontSize: 18, fontWeight: '900' },
  varietyCard: { gap: 0 },
  metricRow: { minHeight: 42, borderBottomWidth: 1, borderColor: theme.colors.border, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  metricRowLabel: { color: theme.colors.muted, fontSize: 13 },
  metricRowValue: { color: theme.colors.ink, fontSize: 13, fontWeight: '800' },
  insightTitle: { color: theme.colors.ink, fontSize: 15, fontWeight: '900' },
  disclaimer: { color: theme.colors.muted, fontSize: 11, lineHeight: 16 },
});
