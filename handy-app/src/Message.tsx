import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors } from "./theme";

type Props = { title: string; text?: string; button?: string; onPress?: () => void };

/** Ganzseitiger Hinweis, z. B. Sperre oder kein Internet. */
export function Message({ title, text, button, onPress }: Props) {
  return (
    <View style={styles.screen}>
      <Text style={styles.title}>{title}</Text>
      {text ? <Text style={styles.text}>{text}</Text> : null}
      {button ? (
        <Pressable
          accessibilityRole="button"
          onPress={onPress}
          style={({ pressed }) => [styles.button, pressed && styles.pressed]}
        >
          <Text style={styles.buttonText}>{button}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
    padding: 32,
    backgroundColor: colors.background,
  },
  title: { color: colors.gold, fontSize: 28, fontWeight: "300", textAlign: "center" },
  text: { color: colors.muted, fontSize: 16, lineHeight: 23, textAlign: "center" },
  button: { marginTop: 12, minHeight: 48, justifyContent: "center", paddingHorizontal: 28, backgroundColor: colors.gold },
  pressed: { opacity: 0.7 },
  buttonText: { color: colors.background, fontSize: 16, fontWeight: "600" },
});
