import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { theme } from '../theme';
import { formatInr } from '../../../src/domain/planner';

export function Page({ children, scroll = true, style }: React.PropsWithChildren<{ scroll?: boolean; style?: StyleProp<ViewStyle> }>) {
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.safe}>
      {scroll
        ? <ScrollView contentContainerStyle={[styles.page, style]} showsVerticalScrollIndicator={false}>{children}</ScrollView>
        : <View style={[styles.page, style]}>{children}</View>}
    </SafeAreaView>
  );
}

export function PageHeading({ eyebrow, title, detail }: { eyebrow?: string; title: string; detail?: string }) {
  return (
    <View style={styles.heading}>
      {eyebrow ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}
      <Text accessibilityRole="header" style={styles.title}>{title}</Text>
      {detail ? <Text style={styles.detail}>{detail}</Text> : null}
    </View>
  );
}

export function Card({ children, style }: React.PropsWithChildren<{ style?: StyleProp<ViewStyle> }>) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function ActionButton({
  label,
  onPress,
  secondary = false,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  secondary?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        secondary && styles.buttonSecondary,
        disabled && styles.buttonDisabled,
        pressed && !disabled && styles.buttonPressed,
      ]}
    >
      <Text style={[styles.buttonText, secondary && styles.buttonTextSecondary]}>{label}</Text>
    </Pressable>
  );
}

export function MutedText({ children }: React.PropsWithChildren) {
  return <Text style={styles.muted}>{children}</Text>;
}

export function Price({ paise, style }: { paise: number; style?: StyleProp<ViewStyle> }) {
  return <Text style={[styles.price, style]}>{formatInr(paise)}</Text>;
}

export function SectionTitle({ children, action }: React.PropsWithChildren<{ action?: string }>) {
  return (
    <View style={styles.sectionTitle}>
      <Text accessibilityRole="header" style={styles.sectionText}>{children}</Text>
      {action ? <Text style={styles.sectionAction}>{action}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.colors.background },
  page: { padding: theme.spacing.screen, gap: 18, paddingBottom: 36 },
  heading: { gap: 4, marginBottom: 2 },
  eyebrow: { color: theme.colors.orangeDark, fontSize: 12, fontWeight: '800', letterSpacing: 1.1, textTransform: 'uppercase' },
  title: { color: theme.colors.ink, fontSize: 28, fontWeight: '800', letterSpacing: -0.5 },
  detail: { color: theme.colors.muted, fontSize: 14, lineHeight: 20 },
  card: { backgroundColor: theme.colors.surface, borderRadius: theme.radius.card, borderColor: theme.colors.border, borderWidth: 1, padding: 16, gap: 12 },
  button: { minHeight: 48, borderRadius: theme.radius.button, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.orange },
  buttonSecondary: { backgroundColor: '#FFF0E1', borderWidth: 1, borderColor: '#FFD4B0' },
  buttonDisabled: { opacity: 0.45 },
  buttonPressed: { opacity: 0.78 },
  buttonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  buttonTextSecondary: { color: theme.colors.orangeDark },
  muted: { color: theme.colors.muted, fontSize: 13, lineHeight: 19 },
  price: { color: theme.colors.ink, fontSize: 15, fontWeight: '800' },
  sectionTitle: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: -8 },
  sectionText: { color: theme.colors.ink, fontSize: 18, fontWeight: '800' },
  sectionAction: { color: theme.colors.orangeDark, fontSize: 12, fontWeight: '800' },
});
