import { router } from 'expo-router';
import { useState } from 'react';
import { FlatList, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, ListRow, Text, TextField } from '@/components/ui';
import { makeStyles, useTheme } from '@/theme';

import { BANKS, selectBank, useSelectedBank } from './banks';

/**
 * Full-screen bank list with search. A route rather than a sheet because the
 * real list is long, and long lists inside a half-open native sheet lose taps
 * on Android.
 */
export function BankPickerScreen() {
  const theme = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const current = useSelectedBank();
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const banks = q ? BANKS.filter((b) => b.toLowerCase().includes(q)) : BANKS;

  return (
    <FlatList
      style={styles.root}
      contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, 16) + 16 }]}
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      data={banks}
      keyExtractor={(b) => b}
      ListHeaderComponent={
        <View style={styles.search}>
          <TextField
            label="Search banks"
            placeholder="Bank name"
            value={query}
            onChangeText={setQuery}
            autoCorrect={false}
            returnKeyType="search"
          />
        </View>
      }
      ListEmptyComponent={(
        <Text variant="bodySm" color="textMute" align="center" style={styles.empty}>
          No bank matches “{query.trim()}”.
        </Text>
      )}
      ItemSeparatorComponent={() => <View style={styles.divider} />}
      renderItem={({ item }) => (
        <ListRow
          title={item}
          leading={<Icon name="bank" size={theme.size.icon} color="textSoft" />}
          trailing={item === current ? <Icon name="check" size={theme.size.icon} color="text" /> : undefined}
          accessibilityState={{ selected: item === current }}
          onPress={() => {
            selectBank(item);
            router.back();
          }}
        />
      )}
    />
  );
}

const useStyles = makeStyles((t) => ({
  root: { flex: 1, backgroundColor: t.colors.background },
  content: { paddingTop: t.space.md },
  search: { paddingHorizontal: t.size.gutter, paddingBottom: t.space.xs },
  empty: { paddingVertical: t.space.xl, paddingHorizontal: t.size.gutter },
  divider: { height: 1, marginLeft: 68, backgroundColor: t.colors.line },
}));
