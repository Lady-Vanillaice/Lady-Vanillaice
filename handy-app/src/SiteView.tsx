import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Alert, BackHandler, Linking, StyleSheet, View } from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import { bridgeScript, parseBridgeMessage } from "./bridge";
import { isOwnPage, linkTarget } from "./links";
import { Message } from "./Message";
import type { AppProfile } from "./profile";
import { shareFile } from "./share-file";
import { colors } from "./theme";

function openOutside(url: string) {
  Linking.openURL(url).catch(() =>
    Alert.alert("Link geht nicht auf", "Dafür fehlt auf diesem Handy die passende App."),
  );
}

export function SiteView({ profile }: { profile: AppProfile }) {
  const web = useRef<WebView<object>>(null);
  const canGoBack = useRef(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  // Zurück-Taste (nur Android)
  useEffect(() => {
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      if (!canGoBack.current) return false;
      web.current?.goBack();
      return true;
    });
    return () => subscription.remove();
  }, []);

  async function onMessage(event: WebViewMessageEvent) {
    // Nur die eigene Seite darf der App etwas schicken.
    if (!isOwnPage(event.nativeEvent.url, profile.hosts)) return;
    const message = parseBridgeMessage(event.nativeEvent.data);
    if (!message) return;
    if (message.type === "open") {
      if (linkTarget(message.url, profile.hosts) !== "blocked") openOutside(message.url);
      return;
    }
    try {
      if (message.type === "file-error") throw new Error("Datei nicht lesbar");
      await shareFile(message.name, message.mime, message.base64);
    } catch {
      Alert.alert("Speichern hat nicht geklappt", "Bitte versuch es noch einmal.");
    }
  }

  return (
    <View style={styles.fill}>
      <WebView<object>
        key={attempt}
        ref={web}
        source={{ uri: profile.startUrl }}
        style={styles.fill}
        containerStyle={styles.fill}
        originWhitelist={["*"]}
        injectedJavaScriptBeforeContentLoaded={bridgeScript}
        onMessage={onMessage}
        onShouldStartLoadWithRequest={(request) => {
          // Eingebettete Inhalte innerhalb der Seite nicht anfassen
          if (request.isTopFrame === false) return true;
          const target = linkTarget(request.url, profile.hosts);
          if (target === "outside") openOutside(request.url);
          return target === "app";
        }}
        onOpenWindow={({ nativeEvent }) => {
          if (linkTarget(nativeEvent.targetUrl, profile.hosts) !== "blocked") openOutside(nativeEvent.targetUrl);
        }}
        onNavigationStateChange={(state) => {
          canGoBack.current = state.canGoBack;
        }}
        onError={() => setFailed(true)}
        onContentProcessDidTerminate={() => web.current?.reload()}
        renderError={() => <View style={styles.cover} />}
        startInLoadingState
        renderLoading={() => (
          <View style={styles.cover}>
            <ActivityIndicator color={colors.gold} size="large" />
          </View>
        )}
        allowsBackForwardNavigationGestures
        pullToRefreshEnabled
        allowsInlineMediaPlayback
        contentInsetAdjustmentBehavior="never"
        applicationNameForUserAgent="LVIApp/1"
      />
      {failed ? (
        <Message
          title="Keine Verbindung"
          text="Die Seite konnte nicht geladen werden. Prüf dein Internet und versuch es noch einmal."
          button="Nochmal laden"
          onPress={() => {
            setFailed(false);
            // Neu aufbauen: „reload“ tut nichts, wenn die erste Seite nie geladen hat.
            setAttempt((value) => value + 1);
          }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.background },
  cover: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.background,
  },
});
