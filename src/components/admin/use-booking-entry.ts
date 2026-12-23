import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import type { ManualBookingValues } from "@/components/admin/admin-shared";
import type { BiSessionValues } from "@/components/admin/bi-session-form";
import { offerCountdown } from "@/components/admin/countdown-offer";
import { createBiSession } from "@/lib/bi-session.functions";
import { createManualBooking } from "@/lib/booking.functions";
import { listCustomers } from "@/lib/customers.functions";
import { listStudios } from "@/lib/studio.functions";

/** Kunden- und Studioliste für die Eintragen-Formulare. */
export function useEntryFormData() {
  const listCustomersFn = useServerFn(listCustomers);
  const listStudiosFn = useServerFn(listStudios);
  const studiosQ = useQuery({ queryKey: ["admin-studios"], queryFn: () => listStudiosFn() });
  const customersQ = useQuery({ queryKey: ["customers"], queryFn: () => listCustomersFn() });
  return { studios: studiosQ.data, customers: customersQ.data ?? [] };
}

/** Nach dem Eintragen Terminplan, Kalender, Kassenbuch und Kunden neu laden. */
function useRefreshBookings() {
  const qc = useQueryClient();
  return async () => {
    await Promise.all(
      ["admin-terminplan", "admin-bookings", "admin-slots", "cashbook", "customers", "public-slots"].map((key) =>
        qc.invalidateQueries({ queryKey: [key], refetchType: "all" }),
      ),
    );
  };
}

export function useCreateManualBooking() {
  const createFn = useServerFn(createManualBooking);
  const refresh = useRefreshBookings();
  return useMutation({
    mutationFn: (input: ManualBookingValues) => createFn({ data: input }),
    onSuccess: async (result) => {
      offerCountdown(result.booking_ids ?? []);
      await refresh();
    },
  });
}

export function useCreateBiSession() {
  const createFn = useServerFn(createBiSession);
  const refresh = useRefreshBookings();
  return useMutation({
    mutationFn: (input: BiSessionValues) => createFn({ data: input }),
    onSuccess: async (result) => {
      offerCountdown(result.booking_ids ?? []);
      await refresh();
    },
  });
}
