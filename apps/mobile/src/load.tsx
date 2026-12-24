import { useNavigation } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { colors } from "./theme";

// Where a read from the backend stands. `error` is what the read threw, for a screen that tells
// failures apart (such as a food USDA doesn't have).
export type Load<Data> = { status: "loading" } | { status: "loaded"; data: Data } | { status: "failed"; error: unknown };

// Reads with `read` as soon as the screen shows, whenever `read` changes, each time the screen comes
// back into view (so a change made on another screen shows at once), and on Try again (`reload`).
// The first read never waits for the screen to be told it is in view, which a screen shown while the
// screens change (such as Today right after profile setup) may never be. While a screen reads again,
// it keeps showing what it had, and only the latest read may answer.
export function useLoad<Data>(read: () => Promise<Data>): { load: Load<Data>; reload: () => void } {
  const [load, setLoad] = useState<Load<Data>>({ status: "loading" });
  const latestReadNumber = useRef(0);

  const startRead = useCallback(() => {
    const readNumber = ++latestReadNumber.current;
    read().then(
      (data) => readNumber === latestReadNumber.current && setLoad({ status: "loaded", data }),
      (error: unknown) => readNumber === latestReadNumber.current && setLoad({ status: "failed", error }),
    );
  }, [read]);

  const navigation = useNavigation();
  useEffect(() => {
    startRead();
    // Read again on coming back, not on the focus that may follow the first read.
    let hasLeft = false;
    const removeBlurListener = navigation.addListener("blur", () => {
      hasLeft = true;
    });
    const removeFocusListener = navigation.addListener("focus", () => {
      if (!hasLeft) return;
      hasLeft = false;
      startRead();
    });
    return () => {
      removeBlurListener();
      removeFocusListener();
    };
  }, [navigation, startRead]);

  const reload = useCallback(() => {
    setLoad({ status: "loading" });
    startRead();
  }, [startRead]);

  return { load, reload };
}

// What a screen shows in place of what it couldn't read: `message` and a Try again button.
export function LoadFailed({ message, onTryAgain }: { message: string; onTryAgain: () => void }) {
  return (
    <View style={styles.failed}>
      <Text style={styles.failedText} accessibilityRole="alert">
        {message}
      </Text>
      <Pressable accessibilityRole="button" onPress={onTryAgain} hitSlop={8}>
        <Text style={styles.tryAgain}>Try again</Text>
      </Pressable>
    </View>
  );
}

// A spinner, while a read hasn't answered yet.
export function Loading() {
  return <ActivityIndicator style={styles.loading} color={colors.textSecondary} />;
}

const styles = StyleSheet.create({
  failed: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginHorizontal: 20,
    marginVertical: 12,
  },
  failedText: {
    flex: 1,
    fontSize: 15,
    color: colors.rose,
  },
  tryAgain: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.accent,
  },
  loading: {
    marginVertical: 16,
  },
});
