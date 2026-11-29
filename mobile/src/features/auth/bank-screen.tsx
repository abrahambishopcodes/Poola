import { router, Stack } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";

import {
  Button,
  Card,
  Icon,
  Screen,
  SegmentedControl,
  Text,
  TextField,
} from "@/components/ui";
import { BRAND } from "@/constants/brand";
import { makeStyles, useTheme } from "@/theme";

import { enterApp } from "./auth-flow";
import { useSelectedBank } from "./banks";

// Placeholder: the payments provider resolves the real account name.
const MOCK_RESOLVED_NAME = "ADA OKAFOR";

type Destination = "bank" | "poola";

const DESTINATIONS: readonly { value: Destination; label: string }[] = [
  { value: "bank", label: "My bank account" },
  { value: "poola", label: `${BRAND.name} account` },
] as const;

/**
 * Last onboarding step: where people pay you. Either an existing bank account
 * (pick the bank, type the 10-digit number, confirm the name the bank returns)
 * or a Poola virtual account opened in the user's name.
 */
export function BankScreen() {
  const theme = useTheme();
  const styles = useStyles();
  const [destination, setDestination] = useState<Destination>("bank");
  const bank = useSelectedBank();
  const [account, setAccount] = useState("");
  const resolved =
    bank && account.length === 10 ? MOCK_RESOLVED_NAME : undefined;

  return (
    <Screen
      footer={
        destination === "bank" ? (
          <Button
            label="Confirm account"
            block
            disabled={!resolved}
            onPress={enterApp}
          />
        ) : (
          // Placeholder: the payment partner opens the virtual account here.
          <Button
            label={`Open my ${BRAND.name} account`}
            block
            onPress={enterApp}
          />
        )
      }
    >
      <Stack.Screen options={{ title: "" }} />
      <View style={styles.copy}>
        <Text variant="headline" accessibilityRole="header">
          Where should people pay you?
        </Text>
        <Text variant="body" color="textSoft">
          When someone settles up, the money goes straight to the account you
          choose.
        </Text>
      </View>

      <SegmentedControl
        label="Where to receive money"
        options={DESTINATIONS}
        value={destination}
        onChange={setDestination}
      />

      {destination === "poola" ? (
        <Card padding="lg" style={styles.poola}>
          <Icon name="wallet" size={theme.size.icon} color="text" />
          <Text variant="titleSm">A {BRAND.name} account in your name</Text>
          <View style={styles.points}>
            <Text variant="bodySm" color="textSoft">
              Money people pay you lands in your {BRAND.name} balance.
            </Text>
            <Text variant="bodySm" color="textSoft">
              Use it to pay expenses and ajo in the app, or send it to any bank
              when you want.
            </Text>
            <Text variant="bodySm" color="textSoft">
              You can add a bank account later in Settings.
            </Text>
          </View>
        </Card>
      ) : null}

      {destination === "bank" ? (
        <View style={styles.fields}>
          <View style={styles.field}>
            <Text variant="labelSm" color="textSoft" nativeID="bank-label">
              Bank
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabelledBy="bank-label"
              accessibilityLabel={bank ? `Bank, ${bank}` : "Choose your bank"}
              onPress={() => router.push("/auth/bank-picker")}
              style={styles.select}
            >
              <Text
                variant="body"
                color={bank ? "text" : "textMute"}
                style={styles.selectValue}
                numberOfLines={1}
              >
                {bank ?? "Choose your bank"}
              </Text>
              <Icon name="chevron" size={theme.size.iconSm} color="textSoft" />
            </Pressable>
          </View>

          <TextField
            label="Account number"
            placeholder="10 digits"
            keyboardType="number-pad"
            maxLength={10}
            value={account}
            onChangeText={(text) => setAccount(text.replace(/\D/g, ""))}
          />
        </View>
      ) : null}

      {destination === "bank" && resolved ? (
        <Card style={styles.resolved} accessibilityLiveRegion="polite">
          <Icon name="check" size={theme.size.icon} color="text" />
          <View style={styles.resolvedText}>
            <Text variant="titleSm">{resolved}</Text>
            <Text variant="bodySm" color="textMute">
              {bank} · {account}
            </Text>
          </View>
        </Card>
      ) : null}
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  copy: { gap: t.space.xs },
  fields: { gap: t.space.md },
  field: { gap: t.space.xs },
  select: {
    minHeight: t.size.input,
    flexDirection: "row",
    alignItems: "center",
    gap: t.space.xs,
    paddingHorizontal: t.space.md,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.surfaceMuted,
    borderWidth: 2,
    borderColor: "transparent",
  },
  selectValue: { flex: 1 },
  resolved: { flexDirection: "row", alignItems: "center", gap: t.space.sm },
  poola: { gap: t.space.sm },
  points: { gap: t.space.xs },
  resolvedText: { flex: 1, gap: t.space["3xs"] },
}));
