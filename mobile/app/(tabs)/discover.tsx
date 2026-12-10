import React, { useMemo, useState } from 'react';
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Search, ShoppingBag, Plus } from 'lucide-react-native';
import { ActionButton, Card, MutedText, Page, PageHeading, Price, SectionTitle } from '../../src/components/ui';
import { getMenuItem } from '../../src/repositories/demoRepository';
import { useDemo } from '../../src/providers/DemoProvider';
import { theme } from '../../src/theme';
import { isAllergenSafe, isDietCompatible } from '../../../src/domain/planner';

export default function DiscoverScreen() {
  const { catalog, addToCart, cart, persona } = useDemo();
  const [query, setQuery] = useState('');
  const [vegetarianOnly, setVegetarianOnly] = useState(false);
  const matches = useMemo(() => {
    const search = query.trim().toLowerCase();
    return catalog.filter((item) => {
      if (!isDietCompatible(persona.diet, item) || !isAllergenSafe(persona.allergens, item).safe) return false;
      if (vegetarianOnly && !item.veg) return false;
      return !search || `${item.name} ${item.restaurantName} ${item.cuisine}`.toLowerCase().includes(search);
    });
  }, [catalog, persona, query, vegetarianOnly]);
  const cartCount = cart.reduce((sum, line) => sum + line.quantity, 0);

  const addItem = async (id: string) => {
    try {
      await addToCart(id);
      Alert.alert('Added to your cart', `${getMenuItem(id)?.name ?? 'Item'} is saved in this device demo.`);
    } catch (error) {
      Alert.alert('Could not add item', error instanceof Error ? error.message : 'Please try again.');
    }
  };

  return (
    <Page>
      <View style={styles.top}>
        <PageHeading eyebrow="Made for campus" title="Find your next favourite" detail="Explore the existing MiseMate demo menu." />
        <Pressable accessibilityLabel={`Cart, ${cartCount} items`} style={styles.cartButton} onPress={() => router.push('/cart')}>
          <ShoppingBag color={theme.colors.ink} size={20} />
          {cartCount > 0 ? <Text style={styles.cartCount}>{cartCount}</Text> : null}
        </Pressable>
      </View>
      <View style={styles.searchBox}>
        <Search size={18} color={theme.colors.muted} />
        <TextInput value={query} onChangeText={setQuery} placeholder="Search meals, cuisines, restaurants" placeholderTextColor="#93969B" style={styles.searchInput} returnKeyType="search" />
      </View>
      <Pressable accessibilityRole="button" accessibilityState={{ selected: vegetarianOnly }} onPress={() => setVegetarianOnly((current) => !current)} style={[styles.filterChip, vegetarianOnly && styles.filterChipActive]}>
        <Text style={[styles.filterText, vegetarianOnly && styles.filterTextActive]}>{vegetarianOnly ? '✓ ' : ''}Vegetarian</Text>
      </Pressable>
      <SectionTitle action={`${matches.length} items`}>Campus menu</SectionTitle>
      {matches.length === 0 ? <Card><MutedText>No items match this search. Try another meal or cuisine.</MutedText></Card> : null}
      {matches.map((item) => (
        <Card key={item.id} style={styles.itemCard}>
          <View style={styles.itemTop}>
            <View style={styles.itemArt}><Text style={styles.emoji}>🍛</Text></View>
            <View style={styles.itemInfo}>
              <Text style={styles.itemName}>{item.name}</Text>
              <Text style={styles.restaurant}>{item.restaurantName} · {item.cuisine}</Text>
              <Text style={styles.itemMeta}>★ {item.rating.toFixed(1)}  ·  {item.prepMin} min  ·  {item.diet.replace('_', ' ')}</Text>
            </View>
          </View>
          <View style={styles.itemBottom}>
            <View>
              <Price paise={item.pricePaise} />
              <Text style={styles.nutrition}>{item.nutrition.quality.toLowerCase()} nutrition</Text>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={`Add ${item.name} to cart`} onPress={() => void addItem(item.id)} style={styles.addButton}>
              <Plus color="#FFFFFF" size={18} />
              <Text style={styles.addText}>Add</Text>
            </Pressable>
          </View>
        </Card>
      ))}
      <ActionButton label="Review cart" secondary onPress={() => router.push('/cart')} />
    </Page>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  cartButton: { flexDirection: 'row', gap: 4, padding: 10, borderRadius: 14, backgroundColor: '#FFFFFF', alignItems: 'center' },
  cartCount: { color: theme.colors.orangeDark, fontWeight: '900', fontSize: 12 },
  searchBox: { minHeight: 50, flexDirection: 'row', gap: 10, alignItems: 'center', borderWidth: 1, borderColor: theme.colors.border, backgroundColor: '#FFFFFF', borderRadius: 15, paddingHorizontal: 14 },
  searchInput: { flex: 1, fontSize: 14, color: theme.colors.ink, paddingVertical: 10 },
  filterChip: { alignSelf: 'flex-start', borderWidth: 1, borderColor: theme.colors.border, backgroundColor: '#FFFFFF', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 9 },
  filterChipActive: { backgroundColor: theme.colors.greenSoft, borderColor: '#C4E8D0' },
  filterText: { color: theme.colors.ink, fontSize: 12, fontWeight: '700' },
  filterTextActive: { color: theme.colors.green },
  itemCard: { padding: 14, gap: 13 },
  itemTop: { flexDirection: 'row', gap: 12 },
  itemArt: { width: 58, height: 58, backgroundColor: '#FFF1E4', borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  emoji: { fontSize: 27 },
  itemInfo: { flex: 1, gap: 3 },
  itemName: { color: theme.colors.ink, fontSize: 14, lineHeight: 19, fontWeight: '800' },
  restaurant: { color: theme.colors.muted, fontSize: 11 },
  itemMeta: { color: theme.colors.warning, fontSize: 11, fontWeight: '700' },
  itemBottom: { borderTopWidth: 1, borderColor: theme.colors.border, paddingTop: 11, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  nutrition: { color: theme.colors.muted, fontSize: 10, marginTop: 2 },
  addButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, minWidth: 82, minHeight: 38, paddingHorizontal: 12, borderRadius: 12, backgroundColor: theme.colors.orange },
  addText: { color: '#FFFFFF', fontWeight: '800', fontSize: 13 },
});
