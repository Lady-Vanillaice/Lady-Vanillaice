import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { Message } from "./Message";
import { profile } from "./profile";
import { SiteView } from "./SiteView";
import { colors } from "./theme";
import { useAppLock } from "./useAppLock";

export default function App() {
  const { locked, hidden, problem, unlock } = useAppLock(profile.lock, profile.lockAfterMs);
  // Vor dem ersten Entsperren nichts laden. Danach bleibt die Seite im
  // Hintergrund offen, damit angefangene Eingaben nicht verloren gehen.
  const [started, setStarted] = useState(!profile.lock);
  useEffect(() => {
    if (!locked) setStarted(true);
  }, [locked]);

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <View style={styles.screen}>
        {started ? (
          <SafeAreaView
            style={styles.screen}
            accessibilityElementsHidden={locked}
            importantForAccessibility={locked ? "no-hide-descendants" : "auto"}
          >
            <SiteView profile={profile} />
          </SafeAreaView>
        ) : null}
        {locked ? (
          <Message
            title={profile.title}
            text={problem ?? "Die App ist gesperrt."}
            button="Entsperren"
            onPress={() => void unlock()}
          />
        ) : hidden ? (
          <Message title={profile.title} />
        ) : null}
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
});
