import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ArrowDownLeft, CircleCheck, Clock3 } from 'lucide-react-native';
import { Card, MutedText, Page, PageHeading, Price, SectionTitle } from '../../src/components/ui';
import { useDemo } from '../../src/providers/DemoProvider';
import { theme } from '../../src/theme';

export default function OrdersScreen() {
  const { orders } = useDemo();
  return (
    <Page>
      <PageHeading eyebrow="Your activity" title="Orders" detail="Demo orders are stored on this device. Nothing is sent to a restaurant." />
      <View style={styles.disclosure}><Text style={styles.disclosureText}>SIMULATED ORDERS · NO REAL PAYMENT</Text></View>
      <SectionTitle action={`${orders.length} total`}>Order history</SectionTitle>
      {orders.length === 0 ? <Card><MutedText>No orders yet. Add something from Discover to try the local checkout.</MutedText></Card> : null}
      {orders.map((order) => {
        const confirmed = ['CONFIRMED', 'PREPARING', 'READY', 'DELIVERED', 'PICKED_UP'].includes(order.state);
        return (
          <Card key={order.id} style={styles.orderCard}>
            <View style={styles.orderTop}>
              <View style={[styles.stateIcon, confirmed ? styles.stateSuccess : styles.statePending]}>
                {confirmed ? <CircleCheck size={18} color={theme.colors.green} /> : <Clock3 size={18} color={theme.colors.warning} />}
              </View>
              <View style={styles.orderHeading}>
                <Text style={styles.restaurant}>{order.restaurantName}</Text>
                <Text style={styles.orderId}>{order.id}</Text>
              </View>
              <Price paise={order.totalPaise} />
            </View>
            <Text style={styles.items} numberOfLines={2}>{order.itemName}</Text>
            <View style={styles.orderBottom}>
              <Text style={styles.status}>{order.state.replaceAll('_', ' ')}</Text>
              <Text style={styles.date}>{order.istDate}</Text>
            </View>
            <View style={styles.timeline}>
              <ArrowDownLeft size={14} color={theme.colors.muted} />
              <MutedText>{order.timeline[order.timeline.length - 1]?.note ?? 'Local demo order'}</MutedText>
            </View>
          </Card>
        );
      })}
    </Page>
  );
}

const styles = StyleSheet.create({
  disclosure: { alignSelf: 'flex-start', borderRadius: 999, backgroundColor: theme.colors.warningSoft, paddingHorizontal: 12, paddingVertical: 8 },
  disclosureText: { color: theme.colors.warning, fontSize: 10, fontWeight: '900', letterSpacing: 0.5 },
  orderCard: { gap: 10 },
  orderTop: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  stateIcon: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  stateSuccess: { backgroundColor: theme.colors.greenSoft },
  statePending: { backgroundColor: theme.colors.warningSoft },
  orderHeading: { flex: 1, gap: 3 },
  restaurant: { color: theme.colors.ink, fontSize: 14, fontWeight: '900' },
  orderId: { color: theme.colors.muted, fontSize: 10 },
  items: { color: theme.colors.ink, fontSize: 12, lineHeight: 18 },
  orderBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  status: { color: theme.colors.green, fontSize: 10, fontWeight: '900' },
  date: { color: theme.colors.muted, fontSize: 10 },
  timeline: { flexDirection: 'row', gap: 5, alignItems: 'center', borderTopWidth: 1, borderColor: theme.colors.border, paddingTop: 8 },
});
