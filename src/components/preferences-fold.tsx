import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTr } from "@/i18n";

/**
 * Aufklappbarer Kasten „Vorlieben & Grenzen“ für die Buchungsformulare.
 * Enthält Pflichtfelder: Fehlt beim Absenden etwas, geht er von selbst auf.
 */
export function PreferencesFold({ className = "", children }: { className?: string; children: ReactNode }) {
  const tr = useTr();
  const ref = useRef<HTMLDetailsElement>(null);
  const [complete, setComplete] = useState(false);
  const [missing, setMissing] = useState(false);

  function check() {
    const ok = !ref.current?.querySelector("input:invalid, select:invalid, textarea:invalid");
    setComplete(ok);
    if (ok) setMissing(false);
  }

  // Nach dem Absenden leert /buchung das Formular.
  useEffect(() => {
    const form = ref.current?.closest("form");
    const onReset = () => { setComplete(false); setMissing(false); };
    form?.addEventListener("reset", onReset);
    return () => form?.removeEventListener("reset", onReset);
  }, []);

  function onInvalid(e: React.FormEvent<HTMLDetailsElement>) {
    const box = ref.current;
    if (!box) return;
    // Sofort öffnen (nicht erst beim nächsten Rendern), sonst kann der Browser das Feld nicht anzeigen.
    box.open = true;
    setMissing(true);
    const field = e.target as HTMLElement;
    const first = field.closest("form")?.querySelector("input:invalid, select:invalid, textarea:invalid");
    if (first === field) requestAnimationFrame(() => field.scrollIntoView({ block: "center" }));
  }

  return (
    <details ref={ref} onInvalidCapture={onInvalid} onInput={check} className="border border-champagne/20 bg-champagne/[0.03]">
      <summary className="cursor-pointer px-4 py-3 text-sm text-champagne hover:text-vanilla transition">
        {tr("+ Vorlieben & Grenzen", "+ Preferences & boundaries")}{" "}
        <span className={complete ? "text-vanilla/60" : "text-vanilla"}>
          {complete ? tr("(ausgefüllt ✓)", "(completed ✓)") : tr("(bitte ausfüllen)", "(please fill in)")}
        </span>
      </summary>
      <div className={`border-t border-champagne/15 ${className}`}>
        {missing && (
          <p role="alert" className="border border-champagne/40 bg-champagne/10 p-3 text-xs text-vanilla">
            {tr("Hier fehlt noch etwas: Bitte fülle Erfahrung, Vorlieben und Tabus aus.", "Something is still missing here: please fill in experience, preferences and taboos.")}
          </p>
        )}
        {children}
      </div>
    </details>
  );
}
