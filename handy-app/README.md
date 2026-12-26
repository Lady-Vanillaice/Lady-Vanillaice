# LVI Admin – Handy-App

Handy-App für den Admin von lady-vanillaice.com, gebaut mit Expo (SDK 58).

Die App zeigt den bestehenden Admin der Homepage. Änderungen am Admin sind
dadurch sofort auch in der App. Dazu kommt, was nur eine App kann:

- Sperre mit Face ID oder iPhone-Code beim Start und nach 1 Minute Pause
- keine Kundendaten in der App-Übersicht des iPhones
- WhatsApp-, Telefon- und Mail-Links öffnen die richtige App
- Dateien (z. B. Kassenbuch) über „Teilen/Sichern“ speichern

In der App stecken keine Schlüssel und keine Kundendaten. Die Anmeldung läuft
wie auf der Homepage, mit E-Mail und Passwort. „Mit Google anmelden“ geht in
Apps nicht, Google sperrt das.

## Aufbau

- `src/profile.ts`: Adresse, Name und Sperre. Hier kommt später die Kunden-App dazu.
- `src/SiteView.tsx`: zeigt die Seite
- `src/bridge.ts`: Dateien und neue Fenster aus der Seite an die App geben
- `src/links.ts`: welcher Link in der App bleibt
- `src/useAppLock.ts`: die Sperre

Der Ordner ist unabhängig von der Homepage und hat eigene Pakete.

## Befehle

    npm ci
    npm run typecheck
    npm test
    npx expo start      # auf dem iPhone mit Expo Go öffnen

## Grenzen

- In Expo Go fragt das iPhone eventuell nach dem Code statt nach Face ID.
- Push-Mitteilungen der App brauchen ein bezahltes Apple-Entwicklerkonto und
  sind noch nicht eingebaut. Die Mitteilungen der Homepage-Variante auf dem
  Home-Bildschirm laufen unverändert weiter.
