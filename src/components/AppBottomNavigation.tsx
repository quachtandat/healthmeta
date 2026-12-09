import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { LineIcon, type LineIconName } from './LineIcon';
import { useLanguage } from '../i18n/LanguageProvider';

const items: { key: 'today' | 'medicine' | 'health' | 'family' | 'personal'; icon: LineIconName; route: string }[] = [
  { key: 'today', icon: 'home', route: '/home' },
  { key: 'medicine', icon: 'pill', route: '/medications' },
  { key: 'health', icon: 'heart', route: '/health' },
  { key: 'family', icon: 'family', route: '/family' },
  { key: 'personal', icon: 'user', route: '/personal' },
];

export function AppBottomNavigation({ active }: { active: (typeof items)[number]['key'] | null }) {
  const { t } = useLanguage();
  return (
    <>
      <View style={styles.bar}>
        {items.map((item) => {
          const selected = active !== null && item.key === active;
          return (
            <Pressable key={item.key} accessibilityRole="button" accessibilityState={{ selected }} style={styles.item} onPress={() => router.replace(item.route as never)}>
              <LineIcon name={item.icon} size={21} color={selected ? '#066B58' : '#526B61'} />
              <Text style={[styles.label, selected && styles.active]}>{t(item.key)}</Text>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.homeArea}><View style={styles.homeIndicator} /></View>
    </>
  );
}

const styles = StyleSheet.create({
  bar: { height: 68, flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFFED', borderTopWidth: 1, borderTopColor: '#E5ECE7', paddingHorizontal: 9, paddingTop: 7, paddingBottom: 2 },
  item: { flex: 1, minWidth: 0, height: 56, alignItems: 'center', justifyContent: 'center', gap: 5 },
  label: { color: '#526B61', fontFamily: 'LatoRegular', fontSize: 11, lineHeight: 14 },
  active: { color: '#066B58', fontFamily: 'LatoBold' },
  homeArea: { height: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFFED' },
  homeIndicator: { width: 126, height: 5, borderRadius: 6, backgroundColor: '#283F34' },
});
