import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { apiUrl, checkServerAnswers } from "../src/api";
import { colors } from "../src/theme";

type ServerState = "checking" | "answering" | "silent";

const messages: Record<ServerState, string> = {
  checking: "Checking the server…",
  answering: "The server answers.",
  silent: "The server doesn't answer.",
};

export default function HealthScreen() {
  const [serverState, setServerState] = useState<ServerState>("checking");

  useEffect(() => {
    let isMounted = true;
    checkServerAnswers().then((isAnswering) => {
      if (isMounted) setServerState(isAnswering ? "answering" : "silent");
    });
    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <View style={styles.screen}>
      <Text style={styles.title}>Plate</Text>
      <View style={styles.card}>
        <View
          style={[
            styles.dot,
            serverState === "answering" && styles.dotAnswering,
            serverState === "silent" && styles.dotSilent,
          ]}
        />
        <View style={styles.cardText}>
          <Text style={styles.message}>{messages[serverState]}</Text>
          <Text style={styles.address}>{apiUrl}</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: "center",
    paddingHorizontal: 20,
    gap: 16,
  },
  title: {
    fontSize: 34,
    fontWeight: "700",
    color: colors.text,
  },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: 18,
    shadowColor: colors.text,
    shadowOpacity: 0.05,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.fill,
  },
  dotAnswering: {
    backgroundColor: colors.teal,
  },
  dotSilent: {
    backgroundColor: colors.rose,
  },
  cardText: {
    flex: 1,
    gap: 2,
  },
  message: {
    fontSize: 17,
    fontWeight: "600",
    color: colors.text,
  },
  address: {
    fontSize: 13,
    color: colors.textSecondary,
  },
});
