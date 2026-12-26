import { Directory, File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { Platform } from "react-native";
import { safeFileName } from "./bridge";

let queue: Promise<void> = Promise.resolve();

/** Öffnet „Teilen/Sichern“. Mehrere Dateien kommen nacheinander dran. */
export function shareFile(name: string, mime: string, base64: string): Promise<void> {
  const job = queue.then(() => shareNow(name, mime, base64));
  queue = job.catch(() => undefined);
  return job;
}

async function shareNow(name: string, mime: string, base64: string) {
  const folder = new Directory(Paths.cache, "teilen");
  if (folder.exists) folder.delete();
  folder.create();
  try {
    const file = new File(folder, safeFileName(name));
    file.write(base64, { encoding: "base64" });
    await Sharing.shareAsync(file.uri, { mimeType: mime || undefined });
  } finally {
    // Android gibt die Datei erst nach dem Schließen weiter, dort räumt der nächste Aufruf auf.
    if (Platform.OS === "ios" && folder.exists) folder.delete();
  }
}
