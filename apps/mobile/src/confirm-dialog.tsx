import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { colors } from "./theme";

// An iOS-style alert asking to confirm a destructive action, such as deleting an entry.
export function ConfirmDialog({
  title,
  message,
  confirmLabel,
  isBusy,
  onCancel,
  onConfirm,
}: {
  title: string;
  message: string;
  confirmLabel: string;
  isBusy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <View style={styles.alert} accessibilityViewIsModal accessibilityLabel={title}>
          <View style={styles.body}>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.message}>{message}</Text>
          </View>
          <View style={styles.actions}>
            <Pressable accessibilityRole="button" onPress={onCancel} style={styles.action}>
              <Text style={styles.cancel}>Cancel</Text>
            </Pressable>
            <View style={styles.actionDivider} />
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: isBusy, busy: isBusy }}
              disabled={isBusy}
              onPress={onConfirm}
              style={styles.action}
            >
              <Text style={styles.destructive}>{confirmLabel}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.3)",
    alignItems: "center",
    justifyContent: "center",
  },
  alert: {
    width: 270,
    borderRadius: 14,
    backgroundColor: "rgba(250, 250, 250, 0.97)",
    overflow: "hidden",
  },
  body: {
    paddingTop: 19,
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  title: {
    fontSize: 17,
    fontWeight: "600",
    textAlign: "center",
    color: colors.text,
  },
  message: {
    fontSize: 13,
    lineHeight: 18,
    textAlign: "center",
    color: colors.text,
    marginTop: 4,
  },
  actions: {
    flexDirection: "row",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(0, 0, 0, 0.2)",
  },
  action: {
    flex: 1,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  actionDivider: {
    width: StyleSheet.hairlineWidth,
    backgroundColor: "rgba(0, 0, 0, 0.2)",
  },
  cancel: {
    fontSize: 17,
    fontWeight: "600",
    color: "#007AFF",
  },
  destructive: {
    fontSize: 17,
    color: "#FF3B30",
  },
});
