import Ionicons from "@expo/vector-icons/Ionicons";
import { Children, Fragment, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View, type ViewStyle } from "react-native";
import { cardShadow, colors } from "./theme";

// The bar over a pushed screen: back on the left, the title, and the screen's action on the right.
export function NavBar({
  backLabel,
  onBack,
  title,
  actionLabel,
  onAction,
  isBusy,
}: {
  backLabel: string;
  onBack: () => void;
  title: string;
  actionLabel: string;
  onAction: () => void;
  isBusy?: boolean;
}) {
  return (
    <View style={styles.navBar}>
      <Pressable accessibilityRole="button" accessibilityLabel={backLabel} onPress={onBack} hitSlop={8} style={styles.navButton}>
        <Ionicons name="chevron-back" size={24} color={colors.accent} />
        <Text style={styles.navButtonLabel}>{backLabel}</Text>
      </Pressable>
      <Text style={styles.navTitle} accessibilityRole="header">
        {title}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: isBusy, busy: isBusy }}
        disabled={isBusy}
        onPress={onAction}
        hitSlop={8}
        style={[styles.navButton, styles.navButtonRight]}
      >
        <Text style={[styles.navButtonLabel, styles.navAction, isBusy && styles.busy]}>{actionLabel}</Text>
      </Pressable>
    </View>
  );
}

export function SectionLabel({ children }: { children: string }) {
  return <Text style={styles.sectionLabel}>{children.toUpperCase()}</Text>;
}

export function Footnote({ children, isError }: { children: ReactNode; isError?: boolean }) {
  return (
    <Text style={[styles.footnote, isError && styles.error]} accessibilityRole={isError ? "alert" : undefined}>
      {children}
    </Text>
  );
}

// A white card; `isFlush` puts its children edge to edge, with a hairline between them.
export function Card({ children, isFlush, style }: { children: ReactNode; isFlush?: boolean; style?: ViewStyle }) {
  if (!isFlush) return <View style={[styles.card, style]}>{children}</View>;
  return (
    <View style={[styles.card, styles.flush, style]}>
      <View style={styles.clip}>
        {Children.toArray(children).map((row, index) => (
          <Fragment key={index}>
            {index > 0 && <View style={styles.divider} />}
            {row}
          </Fragment>
        ))}
      </View>
    </View>
  );
}

// A segmented control: one choice of a few, each a radio for VoiceOver.
export function Segmented<Value extends string>({
  options,
  value,
  onChange,
  isBig,
  style,
}: {
  options: readonly { value: Value; label: string }[];
  value: Value | null;
  onChange: (value: Value) => void;
  isBig?: boolean;
  style?: ViewStyle;
}) {
  return (
    <View style={[styles.segmented, style]} accessibilityRole="radiogroup">
      {options.map((option) => {
        const isOn = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: isOn }}
            onPress={() => onChange(option.value)}
            style={[styles.segment, isBig && styles.segmentBig, isOn && styles.segmentOn]}
          >
            <Text style={[styles.segmentLabel, isBig && styles.segmentLabelBig, isOn && styles.segmentLabelOn]}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export const formStyles = StyleSheet.create({
  row: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  rowLabel: {
    flex: 1,
    fontSize: 17,
    color: colors.text,
  },
  rowValue: {
    fontSize: 17,
    color: colors.textSecondary,
  },
  rowSub: {
    fontSize: 13,
    color: colors.textSecondary,
    marginTop: 2,
  },
  inlineInput: {
    minWidth: 64,
    textAlign: "right",
    fontSize: 17,
    padding: 0,
    color: colors.text,
    fontVariant: ["tabular-nums"],
  },
  unit: {
    minWidth: 26,
    fontSize: 17,
    color: colors.textSecondary,
  },
});

const styles = StyleSheet.create({
  navBar: {
    height: 44,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
  },
  navButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    minHeight: 44,
  },
  navButtonRight: {
    justifyContent: "flex-end",
    paddingRight: 8,
  },
  navButtonLabel: {
    fontSize: 17,
    color: colors.accent,
  },
  navAction: {
    fontWeight: "600",
  },
  busy: {
    opacity: 0.4,
  },
  navTitle: {
    fontSize: 17,
    fontWeight: "600",
    color: colors.text,
    textAlign: "center",
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.textSecondary,
    letterSpacing: 0.4,
    marginTop: 20,
    marginBottom: 8,
    marginHorizontal: 20,
  },
  footnote: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.textSecondary,
    marginTop: 6,
    marginBottom: 16,
    marginHorizontal: 20,
  },
  error: {
    color: colors.rose,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: 20,
    marginHorizontal: 16,
    marginBottom: 12,
    padding: 16,
    ...cardShadow,
  },
  flush: {
    padding: 0,
  },
  clip: {
    borderRadius: 20,
    overflow: "hidden",
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 16,
    backgroundColor: colors.line,
  },
  segmented: {
    flexDirection: "row",
    backgroundColor: colors.fillStrong,
    borderRadius: 10,
    padding: 2,
    gap: 2,
  },
  segment: {
    flex: 1,
    height: 30,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  segmentBig: {
    height: 36,
  },
  segmentOn: {
    backgroundColor: colors.card,
    shadowColor: "#000000",
    shadowOpacity: 0.1,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  segmentLabel: {
    fontSize: 13,
    fontWeight: "500",
    color: colors.text,
  },
  segmentLabelBig: {
    fontSize: 15,
  },
  segmentLabelOn: {
    fontWeight: "600",
  },
});
