import { useId, useState, type ReactNode } from "react";
import { ChevronDown, type LucideIcon } from "lucide-react";

type Tone = "normal" | "good" | "warn";
const TONE: Record<Tone, string> = { normal: "text-vanilla/60", good: "text-green-300", warn: "text-amber-200" };

/** Zugeklappte Karte: Titel und eine Zeile Stand, der Rest erst beim Antippen. Eingaben bleiben beim Zuklappen erhalten. */
export function FoldCard({ icon: Icon, title, info, tone = "normal", defaultOpen = false, open, onOpenChange, id, inner = false, children }: {
  icon?: LucideIcon;
  title: string;
  info?: ReactNode;
  tone?: Tone;
  defaultOpen?: boolean;
  /** Nur setzen, wenn die Seite selbst auf- und zuklappen soll. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  id?: string;
  /** Innerhalb einer anderen Karte: ohne Außenabstand. */
  inner?: boolean;
  children: ReactNode;
}) {
  const [own, setOwn] = useState(defaultOpen);
  const isOpen = open ?? own;
  const bodyId = useId();
  return (
    <section id={id} className={`border ${isOpen ? "border-champagne/40" : "border-champagne/20"} ${inner ? "" : "mb-3 scroll-mt-28 bg-card"}`}>
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={bodyId}
        onClick={() => { setOwn(!isOpen); onOpenChange?.(!isOpen); }}
        className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left hover:bg-champagne/5"
      >
        {Icon && <Icon size={18} className="shrink-0 text-champagne" />}
        <span className="min-w-0 flex-1">
          <span className="block text-base text-vanilla">{title}</span>
          {info && <span className={`block truncate text-sm ${TONE[tone]}`}>{info}</span>}
        </span>
        <ChevronDown size={18} className={`shrink-0 text-champagne/80 transition-transform ${isOpen ? "rotate-180" : ""}`} />
      </button>
      <div id={bodyId} hidden={!isOpen} className="border-t border-champagne/15 p-4">{children}</div>
    </section>
  );
}

/** Der eine Haupt-Knopf einer Karte. */
export const SAVE_BUTTON = "w-full border border-champagne bg-champagne px-4 py-3 text-base font-medium text-background hover:bg-champagne/90 disabled:opacity-40";
