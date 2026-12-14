import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Gift, Pencil, Plus, Save, Trash2, X } from "lucide-react";
import {
  deleteCalendarSpecial,
  formatSpecialCondition,
  listCalendarSpecials,
  parseSpecialMaxCount,
  parseSpecialMinHours,
  saveCalendarSpecial,
  specialHiddenReason,
} from "@/lib/calendar-special.functions";
import { listUpcomingSlots } from "@/lib/public-booking.functions";

export function CalendarSpecialsAdmin() {
  const qc = useQueryClient();
  const listFn = useServerFn(listCalendarSpecials);
  const saveFn = useServerFn(saveCalendarSpecial);
  const deleteFn = useServerFn(deleteCalendarSpecial);
  const specialsQ = useQuery({
    queryKey: ["calendar-specials"],
    queryFn: () => listFn(),
  });
  // Öffentlicher Kalender, um zu zeigen, ob ein SPECIAL dort gerade sichtbar ist.
  const listPublicSlots = useServerFn(listUpcomingSlots);
  const publicSlotsQ = useQuery({
    queryKey: ["public-slots", "admin-specials"],
    queryFn: () => listPublicSlots(),
    staleTime: 60_000,
  });
  const publicSlotByDay = useMemo(() => {
    const map = new Map<string, any>();
    for (const slot of (publicSlotsQ.data ?? []) as any[]) {
      if (!slot?.starts_at) continue;
      const key = new Intl.DateTimeFormat("sv-SE", {
        timeZone: "Europe/Berlin",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date(slot.starts_at));
      if (!map.has(key)) map.set(key, slot);
    }
    return map;
  }, [publicSlotsQ.data]);
  const [date, setDate] = useState("");
  const [title, setTitle] = useState("SPECIAL");
  const [description, setDescription] = useState("");
  const [outfit, setOutfit] = useState("");
  const [minHoursInput, setMinHoursInput] = useState("");
  const [maxCountInput, setMaxCountInput] = useState("");
  const [editingDate, setEditingDate] = useState<string | null>(null);

  const resetForm = () => {
    setDate("");
    setTitle("SPECIAL");
    setDescription("");
    setOutfit("");
    setMinHoursInput("");
    setMaxCountInput("");
    setEditingDate(null);
  };

  const sorted = useMemo(
    () => [...(specialsQ.data ?? [])].sort((a, b) => a.date.localeCompare(b.date)),
    [specialsQ.data],
  );

  const minHours = parseSpecialMinHours(minHoursInput);
  const minHoursInvalid = minHours !== null && (Number.isNaN(minHours) || minHours < 0.5 || minHours > 24);
  const maxCount = parseSpecialMaxCount(maxCountInput);
  const maxCountInvalid = maxCount !== null && (Number.isNaN(maxCount) || maxCount < 1 || maxCount > 99);
  const conditionPreview = minHoursInvalid ? "" : formatSpecialCondition(minHours, "de");

  const saveMut = useMutation({
    mutationFn: async () => {
      if (minHoursInvalid) throw new Error("Bitte bei der Bedingung eine Zahl zwischen 0,5 und 24 eingeben.");
      if (maxCountInvalid) throw new Error("Bitte bei der Anzahl eine ganze Zahl zwischen 1 und 99 eingeben.");
      if (editingDate && editingDate !== date) {
        await deleteFn({ data: { date: editingDate } });
      }
      return saveFn({
        data: {
          date,
          title: title.trim() || "SPECIAL",
          description: description.trim(),
          outfit: outfit.trim() || null,
          minHours: minHours ?? null,
          maxCount: maxCount ?? null,
        },
      });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["calendar-specials"] });
      resetForm();
    },
  });

  const deleteMut = useMutation({
    mutationFn: (specialDate: string) => deleteFn({ data: { date: specialDate } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["calendar-specials"] }),
  });

  return (
    <section className="mt-8 border border-champagne/20 bg-card p-5 space-y-5">
      <div className="flex items-start gap-3">
        <Gift className="text-champagne mt-0.5" size={20} />
        <div>
          <div className="eyebrow text-champagne">SPECIAL</div>
          <h2 className="font-display text-xl text-vanilla">
            {editingDate ? "Kalender-Special bearbeiten" : "Kalender-Special anlegen"}
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-vanilla/55">
            Zum Beispiel Weihnachten, Geburtstag oder ein Geschenk-Special. Öffentlich erscheint am Datum „SPECIAL“ und beim Anklicken dein Zusatztext.
          </p>
        </div>
      </div>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!date || !description.trim() || minHoursInvalid || maxCountInvalid) return;
          saveMut.mutate();
        }}
        className="grid gap-3"
      >
        <label className="grid gap-1 text-xs text-vanilla/65">
          Datum
          <input
            type="date"
            required
            value={date}
            onChange={(event) => setDate(event.target.value)}
            className="luxe-input"
          />
        </label>
        <label className="grid gap-1 text-xs text-vanilla/65">
          Titel
          <input
            required
            maxLength={80}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="z. B. Weihnachts-SPECIAL"
            className="luxe-input"
          />
        </label>
        <label className="grid gap-1 text-xs text-vanilla/65">
          Bedingung: Mindestdauer in Stunden (optional)
          <input
            inputMode="decimal"
            value={minHoursInput}
            onChange={(event) => setMinHoursInput(event.target.value)}
            placeholder="z. B. 2 oder 1,5"
            className="luxe-input"
            aria-invalid={minHoursInvalid}
          />
          {minHoursInvalid ? (
            <span className="text-bordeaux">Bitte eine Zahl zwischen 0,5 und 24 eingeben.</span>
          ) : conditionPreview ? (
            <span className="text-champagne/80">Öffentlich: Bedingung: {conditionPreview}</span>
          ) : (
            <span className="text-vanilla/40">Leer lassen, wenn es keine Mindestdauer gibt.</span>
          )}
        </label>
        <label className="grid gap-1 text-xs text-vanilla/65">
          Anzahl: Wie viele gibt es von diesem SPECIAL? (optional)
          <input
            inputMode="numeric"
            value={maxCountInput}
            onChange={(event) => setMaxCountInput(event.target.value)}
            placeholder="z. B. 2"
            className="luxe-input"
            aria-invalid={maxCountInvalid}
          />
          {maxCountInvalid ? (
            <span className="text-bordeaux">Bitte eine ganze Zahl zwischen 1 und 99 eingeben.</span>
          ) : maxCount ? (
            <span className="text-champagne/80">
              Nach {maxCount} {maxCount === 1 ? "Buchung" : "Buchungen"} an diesem Tag verschwindet das SPECIAL aus dem Kalender. Stornos geben wieder frei.
            </span>
          ) : (
            <span className="text-vanilla/40">Leer lassen, wenn es beliebig viele gibt.</span>
          )}
        </label>
        <label className="grid gap-1 text-xs text-vanilla/65">
          Outfit (optional)
          <input
            maxLength={200}
            value={outfit}
            onChange={(event) => setOutfit(event.target.value)}
            placeholder="z. B. rotes Latex-Outfit mit Overknees"
            className="luxe-input"
          />
        </label>
        <label className="grid gap-1 text-xs text-vanilla/65">
          Öffentlicher Zusatztext
          <textarea
            required
            maxLength={1200}
            rows={4}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="z. B. Zu jeder Session gibt es an diesem Tag eine kleine Weihnachtsüberraschung von mir."
            className="luxe-input resize-y"
          />
        </label>
        <div className="flex flex-wrap gap-2">
          <button
            type="submit"
            disabled={saveMut.isPending || !date || !description.trim() || minHoursInvalid || maxCountInvalid}
            className="btn-gold inline-flex w-fit items-center gap-2 disabled:opacity-40"
          >
            {saveMut.isPending ? <Save size={15} /> : editingDate ? <Save size={15} /> : <Plus size={15} />}
            {saveMut.isPending
              ? "Speichere…"
              : editingDate
                ? "Änderungen speichern"
                : "SPECIAL speichern"}
          </button>
          {editingDate && (
            <button
              type="button"
              onClick={resetForm}
              disabled={saveMut.isPending}
              className="btn-outline-gold inline-flex w-fit items-center gap-2 disabled:opacity-40"
            >
              <X size={15} />
              Abbrechen
            </button>
          )}
        </div>
        {saveMut.error && (
          <p className="text-xs text-bordeaux">{(saveMut.error as Error).message}</p>
        )}
      </form>

      {sorted.length > 0 && (
        <div className="border-t border-champagne/15 pt-4 space-y-3">
          <div className="eyebrow text-champagne/80">Aktive Specials</div>
          {sorted.map((special) => (
            <div
              key={special.date}
              className="flex items-start justify-between gap-3 border border-champagne/15 p-3"
            >
              <div className="min-w-0">
                <div className="text-sm text-champagne">
                  {new Date(`${special.date}T12:00:00`).toLocaleDateString("de-DE")}
                  {" · "}
                  {special.title}
                </div>
                {special.minHours != null && (
                  <p className="mt-1 text-xs text-champagne/80">
                    Bedingung: {formatSpecialCondition(special.minHours, "de")}
                  </p>
                )}
                {special.maxCount != null && (
                  <p className="mt-1 text-xs text-champagne/80">
                    Gebucht: {special.bookedCount} von {special.maxCount}
                  </p>
                )}
                {(() => {
                  if (!publicSlotsQ.data) return null;
                  const reason = specialHiddenReason(special, publicSlotByDay.get(special.date));
                  if (reason === "soldOut") {
                    return <p className="mt-1 text-xs text-bordeaux">Ausgebucht – im Kalender ausgeblendet</p>;
                  }
                  if (reason === "noTime") {
                    return <p className="mt-1 text-xs text-vanilla/45">Im Kalender ausgeblendet: an dem Tag ist (nicht mehr) genug freie Zeit</p>;
                  }
                  return <p className="mt-1 text-xs text-emerald-300/80">Im Kalender sichtbar</p>;
                })()}
                {special.outfit && (
                  <p className="mt-1 text-xs text-champagne/80">
                    Outfit: {special.outfit}
                  </p>
                )}
                <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-vanilla/60">
                  {special.description}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setEditingDate(special.date);
                    setDate(special.date);
                    setTitle(special.title);
                    setOutfit(special.outfit ?? "");
                    setMinHoursInput(special.minHours != null ? String(special.minHours).replace(".", ",") : "");
                    setMaxCountInput(special.maxCount != null ? String(special.maxCount) : "");
                    setDescription(special.description);
                  }}
                  disabled={saveMut.isPending || deleteMut.isPending}
                  className="p-2 text-vanilla/45 hover:text-champagne disabled:opacity-40"
                  aria-label="SPECIAL bearbeiten"
                  title="SPECIAL bearbeiten"
                >
                  <Pencil size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (confirm("Dieses SPECIAL wirklich entfernen?")) {
                      deleteMut.mutate(special.date);
                      if (editingDate === special.date) resetForm();
                    }
                  }}
                  disabled={deleteMut.isPending || saveMut.isPending}
                  className="p-2 text-vanilla/45 hover:text-bordeaux disabled:opacity-40"
                  aria-label="SPECIAL löschen"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
