import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { ChevronLeft, RotateCcw, UserRound } from 'lucide-react-native';
import { ActionButton, Card, MutedText, Page, PageHeading, SectionTitle } from '../src/components/ui';
import { PERSONAS } from '../../src/data/seedData';
import { useDemo } from '../src/providers/DemoProvider';
import { theme } from '../src/theme';

export default function SettingsScreen() {
  const { persona, changePersona, reset } = useDemo();
  const [resetting, setResetting] = useState(false);

  const resetDemo = () => {
    Alert.alert('Reset local demo?', 'This removes your local cart, plan changes and demo orders, then restores the original sample data.', [
      { text: 'Keep my data', style: 'cancel' },
      {
        text: 'Reset demo',
        style: 'destructive',
        onPress: () => {
          setResetting(true);
          void reset().then(() => Alert.alert('Demo data restored', 'The original on-device demo data is ready again.'))
            .catch((error: unknown) => Alert.alert('Reset failed', error instanceof Error ? error.message : 'Please try again.'))
            .finally(() => setResetting(false));
        },
      },
    ]);
  };

  return (
    <Page>
      <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.back}><ChevronLeft size={20} color={theme.colors.ink} /><Text style={styles.backText}>Back</Text></Pressable>
      <PageHeading eyebrow="Your MiseMate" title="Profile & settings" detail="Demo account and preferences are stored locally." />
      <Card style={styles.profile}>
        <View style={styles.avatar}><UserRound size={22} color={theme.colors.orangeDark} /></View>
        <View style={styles.profileCopy}>
          <Text style={styles.name}>{persona.name}</Text>
          <MutedText>{persona.program} · {persona.residence}</MutedText>
          <Text style={styles.demoBadge}>DEMO STUDENT</Text>
        </View>
      </Card>
      <SectionTitle>Switch demo persona</SectionTitle>
      {PERSONAS.map((candidate) => (
        <Pressable key={candidate.id} accessibilityRole="button" accessibilityState={{ selected: candidate.id === persona.id }} onPress={() => void changePersona(candidate)} style={[styles.persona, candidate.id === persona.id && styles.personaSelected]}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={styles.personaName}>{candidate.name} · {candidate.diet.replace('_', ' ')}</Text>
            <Text style={styles.personaDetail}>{candidate.goal}</Text>
          </View>
          <Text style={styles.selection}>{candidate.id === persona.id ? 'ACTIVE' : 'SELECT'}</Text>
        </Pressable>
      ))}
      <Card style={styles.dataCard}>
        <Text style={styles.dataTitle}>Offline demo mode</Text>
        <MutedText>Catalogue, cart, weekly plan and simulated order history are available without signing in or connecting to the backend.</MutedText>
        <MutedText>API mode is not connected in this mobile build. No credentials or real payment details are stored.</MutedText>
      </Card>
      <ActionButton label={resetting ? 'Restoring demo data…' : 'Reset demo data'} secondary disabled={resetting} onPress={resetDemo} />
      <View style={styles.version}><RotateCcw size={14} color={theme.colors.muted} /><Text style={styles.versionText}>Swiggy MiseMate · Mobile demo 1.0.0</Text></View>
    </Page>
  );
}

const styles = StyleSheet.create({
  back: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 3, minHeight: 36 },
  backText: { color: theme.colors.ink, fontSize: 13, fontWeight: '700' },
  profile: { flexDirection: 'row', alignItems: 'center', gap: 13 },
  avatar: { width: 48, height: 48, borderRadius: 16, backgroundColor: '#FFF0E1', alignItems: 'center', justifyContent: 'center' },
  profileCopy: { gap: 4 },
  name: { color: theme.colors.ink, fontSize: 17, fontWeight: '900' },
  demoBadge: { color: theme.colors.green, fontSize: 9, fontWeight: '900', letterSpacing: 0.6 },
  persona: { minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: theme.colors.border, paddingHorizontal: 14, paddingVertical: 11, borderRadius: 16 },
  personaSelected: { borderColor: theme.colors.orange, backgroundColor: '#FFF7F0' },
  personaName: { color: theme.colors.ink, fontSize: 13, fontWeight: '800' },
  personaDetail: { color: theme.colors.muted, fontSize: 11, lineHeight: 16 },
  selection: { color: theme.colors.orangeDark, fontSize: 9, fontWeight: '900' },
  dataCard: { backgroundColor: theme.colors.greenSoft, borderColor: '#CAEBD7' },
  dataTitle: { color: theme.colors.green, fontSize: 14, fontWeight: '900' },
  version: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 5 },
  versionText: { color: theme.colors.muted, fontSize: 10 },
});
