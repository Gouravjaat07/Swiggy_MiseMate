import React from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react-native';
import { ActionButton, Card, MutedText, Page, PageHeading, Price, SectionTitle } from '../src/components/ui';
import { getMenuItem } from '../src/repositories/demoRepository';
import { useDemo } from '../src/providers/DemoProvider';
import { theme } from '../src/theme';
import { formatInr } from '../../src/domain/planner';
import { calculateCartTotals, DEMO_DELIVERY_FEE_PAISE } from '../src/domain/commerce';

export default function CartScreen() {
  const { cart, catalog, changeQuantity, checkout } = useDemo();
  const { subtotalPaise: subtotal, totalPaise: total } = calculateCartTotals(cart, catalog);

  const completeCheckout = async () => {
    try {
      const order = await checkout();
      Alert.alert(
        'Demo order confirmed',
        `${order.id} is saved on this device. DEMO PAYMENT — NO REAL MONEY WILL BE MOVED.`,
        [{ text: 'View orders', onPress: () => router.replace('/(tabs)/orders') }],
      );
    } catch (error) {
      Alert.alert('Checkout not completed', error instanceof Error ? error.message : 'Please review your cart and try again.');
    }
  };

  return (
    <Page>
      <PageHeading eyebrow="Review before confirming" title="Your cart" detail="Items and totals stay on this device in demo mode." />
      {cart.length === 0 ? (
        <Card style={styles.empty}>
          <View style={styles.emptyIcon}><ShoppingBag size={25} color={theme.colors.orangeDark} /></View>
          <Text style={styles.emptyTitle}>Your cart is waiting</Text>
          <MutedText>Explore the campus demo menu and add a meal to continue.</MutedText>
          <ActionButton label="Browse meals" onPress={() => router.replace('/(tabs)/discover')} />
        </Card>
      ) : (
        <>
          <SectionTitle>{cart.reduce((sum, line) => sum + line.quantity, 0)} items</SectionTitle>
          {cart.map((line) => {
            const item = getMenuItem(line.menuItemId);
            if (!item) return null;
            return (
              <Card key={line.menuItemId} style={styles.lineCard}>
                <View style={styles.lineText}>
                  <Text style={styles.itemName}>{item.name}</Text>
                  <MutedText>{item.restaurantName}</MutedText>
                  <Price paise={item.pricePaise * line.quantity} />
                </View>
                <View style={styles.quantity}>
                  <Pressable accessibilityLabel={`Remove one ${item.name}`} onPress={() => void changeQuantity(item.id, line.quantity - 1)} style={styles.qtyButton}>
                    {line.quantity === 1 ? <Trash2 size={15} color={theme.colors.orangeDark} /> : <Minus size={15} color={theme.colors.orangeDark} />}
                  </Pressable>
                  <Text style={styles.qtyText}>{line.quantity}</Text>
                  <Pressable accessibilityLabel={`Add one ${item.name}`} onPress={() => void changeQuantity(item.id, line.quantity + 1)} style={styles.qtyButton}>
                    <Plus size={15} color={theme.colors.orangeDark} />
                  </Pressable>
                </View>
              </Card>
            );
          })}
          <Card style={styles.totalCard}>
            <Text style={styles.summaryTitle}>Bill details</Text>
            <SummaryRow label="Item subtotal" value={formatInr(subtotal)} />
            <SummaryRow label="Campus demo fee" value={formatInr(DEMO_DELIVERY_FEE_PAISE)} />
            <View style={styles.divider} />
            <SummaryRow label="Total" value={formatInr(total)} strong />
          </Card>
          <Card style={styles.paymentNotice}>
            <Text style={styles.noticeTitle}>DEMO PAYMENT — NO REAL MONEY WILL BE MOVED</Text>
            <MutedText>Checkout creates a local simulated order only. No payment provider or restaurant is contacted.</MutedText>
          </Card>
          <ActionButton label={`Confirm demo order · ${formatInr(total)}`} onPress={() => void completeCheckout()} />
        </>
      )}
    </Page>
  );
}

function SummaryRow({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return <View style={styles.summaryRow}><Text style={[styles.summaryLabel, strong && styles.strong]}>{label}</Text><Text style={[styles.summaryLabel, strong && styles.strong]}>{value}</Text></View>;
}

const styles = StyleSheet.create({
  empty: { alignItems: 'center', paddingVertical: 28 },
  emptyIcon: { width: 58, height: 58, borderRadius: 19, backgroundColor: '#FFF0E1', alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { color: theme.colors.ink, fontSize: 17, fontWeight: '900' },
  lineCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  lineText: { flex: 1, gap: 3 },
  itemName: { color: theme.colors.ink, fontSize: 14, fontWeight: '800' },
  quantity: { flexDirection: 'row', gap: 10, alignItems: 'center', backgroundColor: '#FFF7F0', borderRadius: 12, padding: 5 },
  qtyButton: { width: 30, height: 30, borderRadius: 9, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  qtyText: { minWidth: 15, textAlign: 'center', color: theme.colors.ink, fontWeight: '900' },
  totalCard: { gap: 10 },
  summaryTitle: { color: theme.colors.ink, fontSize: 16, fontWeight: '900' },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between' },
  summaryLabel: { color: theme.colors.muted, fontSize: 13 },
  strong: { color: theme.colors.ink, fontWeight: '900', fontSize: 15 },
  divider: { height: 1, backgroundColor: theme.colors.border },
  paymentNotice: { backgroundColor: theme.colors.warningSoft, borderColor: '#FFE0A6' },
  noticeTitle: { color: theme.colors.warning, fontSize: 11, fontWeight: '900', lineHeight: 16 },
});
