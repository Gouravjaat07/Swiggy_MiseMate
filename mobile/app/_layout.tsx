import React from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { DemoProvider, useDemo } from '../src/providers/DemoProvider';
import { theme } from '../src/theme';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <DemoProvider>
        <StatusBar style="dark" />
        <AppNavigator />
      </DemoProvider>
    </SafeAreaProvider>
  );
}

function AppNavigator() {
  const { ready, error } = useDemo();
  if (!ready) {
    return <View style={styles.startup}><ActivityIndicator color={theme.colors.orange} /><Text style={styles.startupText}>Preparing your offline demo…</Text></View>;
  }
  if (error) {
    return <View style={styles.startup}><Text style={styles.errorTitle}>Demo data could not be opened</Text><Text style={styles.startupText}>{error}</Text></View>;
  }
  return <Stack screenOptions={{
    headerShown: false,
    contentStyle: { backgroundColor: theme.colors.background },
    animation: 'slide_from_right',
  }} />;
}

const styles = StyleSheet.create({
  startup: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 28, backgroundColor: theme.colors.background },
  startupText: { color: theme.colors.muted, fontSize: 14, textAlign: 'center' },
  errorTitle: { color: theme.colors.ink, fontSize: 18, fontWeight: '800', textAlign: 'center' },
});
