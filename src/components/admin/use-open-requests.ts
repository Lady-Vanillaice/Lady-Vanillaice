import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { needsNewAppointment, statusBucket, type StatusBooking } from "@/lib/appointment-inbox";
import { listCamInterest } from "@/lib/cam-interest.functions";
import { listAdminChats } from "@/lib/chat.functions";
import { listPhotoshootRequests } from "@/lib/photoshooting.functions";
import { listPreparationRequests } from "@/lib/preparation.functions";
import { listProgramRequests } from "@/lib/program-requests.functions";
import { listWornItemsRequests } from "@/lib/worn-items.functions";

type OpenBooking = StatusBooking & { id: string; duration: string | null };

const REFRESH = { refetchInterval: 60_000, staleTime: 30_000 } as const;

/**
 * Zählt alles, was noch auf eine Antwort wartet. Die Query-Keys sind dieselben wie
 * auf den einzelnen Seiten, damit die Zahl nach dem Bearbeiten sofort stimmt.
 */
export function useOpenRequests() {
  const chatsFn = useServerFn(listAdminChats);
  const photosFn = useServerFn(listPhotoshootRequests);
  const prepFn = useServerFn(listPreparationRequests);
  const wornFn = useServerFn(listWornItemsRequests);
  const camFn = useServerFn(listCamInterest);
  const programFn = useServerFn(listProgramRequests);

  const bookingsQ = useQuery({
    queryKey: ["admin-bookings", "open-requests"],
    queryFn: async (): Promise<OpenBooking[]> => {
      const { data, error } = await supabase
        .from("bookings")
        .select("id, duration, message, status, requested_start, completed_at, fully_paid, cash_received_at, created_at")
        .in("status", ["pending", "rescheduling", "open"]);
      if (error) throw error;
      // Die erzeugten Datenbank-Typen kennen noch nicht alle Spalten (wie auf den anderen Admin-Seiten).
      return (data ?? []) as unknown as OpenBooking[];
    },
    ...REFRESH,
  });
  const chatsQ = useQuery({ queryKey: ["admin-chats"], queryFn: () => chatsFn(), ...REFRESH });
  const photosQ = useQuery({ queryKey: ["admin-photoshoot-requests"], queryFn: () => photosFn(), ...REFRESH });
  const prepQ = useQuery({ queryKey: ["preparation-requests"], queryFn: () => prepFn(), ...REFRESH });
  const wornQ = useQuery({ queryKey: ["worn-items-requests"], queryFn: () => wornFn(), ...REFRESH });
  const camQ = useQuery({ queryKey: ["cam-interest"], queryFn: () => camFn(), ...REFRESH });
  const programQ = useQuery({ queryKey: ["program-requests"], queryFn: () => programFn(), ...REFRESH });

  const openBookings = (bookingsQ.data ?? []).filter((b) => statusBucket(b) === "offen");
  const custom = openBookings.filter((b) => b.duration === "Custom Content").length;
  // Wie auf der Seite „Termin-Anfragen“: „Neuer Termin“ zählt nicht als offen.
  const termine = openBookings.filter((b) => b.duration !== "Custom Content" && !needsNewAppointment(b)).length;
  const openPrograms = (programQ.data ?? []).filter((r) => r.status === "open");
  const counts = {
    chat: (chatsQ.data ?? []).filter((c) => c.unread > 0).length,
    termine,
    custom,
    cam: (camQ.data ?? []).filter((e) => e.status === "waiting").length,
    vorbereitung: (prepQ.data ?? []).filter((r) => r.status === "open").length,
    fotoshooting: (photosQ.data ?? []).filter((r) => r.status === "pending").length,
    waesche: (wornQ.data ?? []).filter((r) => r.status === "open").length,
    keyholding: openPrograms.filter((r) => r.kind === "keyholding").length,
    langzeit: openPrograms.filter((r) => r.kind === "langzeit").length,
  };
  return {
    counts,
    total: Object.values(counts).reduce((sum, n) => sum + n, 0),
    failed: [bookingsQ, chatsQ, photosQ, prepQ, wornQ, programQ, camQ].some((q) => q.isError),
  };
}
