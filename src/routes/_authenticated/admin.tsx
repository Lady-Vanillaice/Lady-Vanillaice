import { createFileRoute, Outlet, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { getMyRole } from "@/lib/booking.functions";
import { getAdmin2faStatus, sendAdmin2faCode, verifyAdmin2faCode } from "@/lib/admin-2fa.functions";
import {
  requestAdminAccess,
  getMyAdminRequest,
} from "@/lib/admin-access.functions";
import { PageHeader } from "@/components/site/PageHeader";
import { AdminBottomNav } from "@/components/admin/AdminBottomNav";
import { ShieldAlert, UserPlus } from "lucide-react";
import { format } from "date-fns";
import { de } from "date-fns/locale";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [
      { title: "Admin — Lady Vanilla Ice" },
      { name: "robots", content: "noindex,nofollow" },
      // viewport-fit=cover: nur so kennt die Leiste unten den Abstand zum iPhone-Strich.
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
    ],
  }),
  component: AdminLayout,
});

function AdminLayout() {
  // 2-Faktor-Login: erst Code aus der E-Mail, dann Admin-Bereich.
  const statusFn = useServerFn(getAdmin2faStatus);
  const [verified, setVerified] = useState<boolean | null>(null);
  useEffect(() => {
    statusFn().then((r) => setVerified(r.verified)).catch(() => setVerified(false));
  }, [statusFn]);
  if (verified === null) return <div className="min-h-screen pt-40 text-center text-vanilla/60">Wird geladen…</div>;
  if (!verified) return <TwoFactorGate onDone={() => setVerified(true)} />;
  return <AdminLayoutInner />;
}

function TwoFactorGate({ onDone }: { onDone: () => void }) {
  const navigate = useNavigate();
  const sendFn = useServerFn(sendAdmin2faCode);
  const verifyFn = useServerFn(verifyAdmin2faCode);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const cleanErr = (e: unknown) => {
    const m = e instanceof Error ? e.message : "";
    return m && m.length < 200 && !m.startsWith("[") ? m : "Das hat nicht geklappt. Bitte noch einmal versuchen.";
  };
  async function send() {
    setBusy(true); setErr(null);
    try { const r = await sendFn(); setSentTo(r.sentTo); } catch (e) { setErr(cleanErr(e)); } finally { setBusy(false); }
  }
  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr(null);
    try { await verifyFn({ data: { code: code.replace(/\s/g, "") } }); onDone(); } catch (e2) { setErr(cleanErr(e2)); } finally { setBusy(false); }
  }
  useEffect(() => { void send(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <PageHeader eyebrow="Sicherheit" title={<>Code <em className="font-script gold-text not-italic">eingeben</em></>} />
      <section className="py-16">
        <div className="container-luxe max-w-md text-center bg-card border border-champagne/20 p-8">
          <ShieldAlert className="mx-auto text-champagne mb-4" size={30} />
          <p className="text-vanilla/70 mb-5 leading-relaxed text-sm">
            {sentTo ? <>Ich habe dir einen 6-stelligen Code an <strong>{sentTo}</strong> geschickt. Er gilt 10 Minuten.</> : busy ? "Code wird verschickt…" : "Wir schicken dir einen Code per E-Mail."}
          </p>
          <form onSubmit={verify} className="space-y-3">
            <input
              className="input-luxe w-full text-center text-2xl tracking-[0.5em]"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={7}
              placeholder="••••••"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/[^\d]/g, "").slice(0, 6))}
              autoFocus
            />
            <button type="submit" disabled={busy || code.length !== 6} className="btn-gold w-full disabled:opacity-40">Bestätigen</button>
          </form>
          {err && <p className="mt-3 text-xs text-bordeaux">{err}</p>}
          <button type="button" onClick={send} disabled={busy} className="mt-5 text-xs text-vanilla/50 hover:text-champagne uppercase tracking-widest disabled:opacity-40">Neuen Code schicken</button>
          <p className="mt-4 text-[0.7rem] text-vanilla/40">Dieses Gerät wird danach 30 Tage gemerkt.</p>
          <button type="button" onClick={async () => { await supabase.auth.signOut(); navigate({ to: "/" }); }} className="mt-4 block mx-auto text-xs text-vanilla/40 hover:text-champagne uppercase tracking-widest">Abmelden</button>
        </div>
      </section>
    </>
  );
}

function AdminLayoutInner() {
  const navigate = useNavigate();
  const checkRole = useServerFn(getMyRole);
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [checking, setChecking] = useState(false);
  const [diag, setDiag] = useState<Awaited<ReturnType<typeof getMyRole>> | null>(null);
  const [diagError, setDiagError] = useState<string | null>(null);

  useEffect(() => {
    checkRole()
      .then((r) => {
        setDiag(r);
        setIsAdmin(r.isAdmin);
      })
      .catch(() => setIsAdmin(false));
  }, [checkRole]);

  async function verifyRole() {
    setChecking(true);
    setDiagError(null);
    try {
      const r = await checkRole();
      setDiag(r);
      setIsAdmin(r.isAdmin);
    } catch (e) {
      setDiagError(e instanceof Error ? e.message : "Unbekannter Fehler");
    } finally {
      setChecking(false);
    }
  }

  async function logout() {
    await supabase.auth.signOut();
    navigate({ to: "/" });
  }

  if (isAdmin === null) {
    return <div className="min-h-screen pt-40 text-center text-vanilla/60">Wird geladen…</div>;
  }

  if (!isAdmin) {
    return (
      <>
        <PageHeader eyebrow="Zugriff" title={<>Kein <em className="font-script gold-text not-italic">Admin-Zugriff</em></>} />
        <section className="py-20">
          <div className="container-luxe max-w-md text-center bg-card border border-champagne/20 p-10">
            <ShieldAlert className="mx-auto text-bordeaux mb-4" size={32} />
            <p className="text-vanilla/70 mb-6 leading-relaxed">
              Dein Konto hat keine Admin-Rechte. Bitte den bestehenden Admin um Freischaltung.
            </p>
            <button onClick={verifyRole} disabled={checking} className="btn-outline-gold w-full mt-3">
              {checking ? "Prüfe…" : "Admin prüfen"}
            </button>

            {diag && (
              <div className="mt-5 text-left text-xs bg-anthracite/40 border border-champagne/15 p-4 space-y-2">
                <div className={diag.isAdmin ? "text-green-300" : "text-vanilla/80"}>
                  {diag.reason}
                </div>
                <div className="text-vanilla/45 pt-2 border-t border-champagne/10 space-y-1">
                  <div>E-Mail: {diag.email ?? "—"}</div>
                  <div>User-ID: <span className="font-mono">{diag.userId}</span></div>
                  <div>Rollen: {diag.roles.length ? diag.roles.join(", ") : "keine"}</div>
                  <div>Admins gesamt: {diag.adminCount}</div>
                </div>
              </div>
            )}
            {diagError && (
              <div className="mt-5 text-left text-xs bg-bordeaux/20 border border-bordeaux/40 text-vanilla p-4">
                {diagError}
              </div>
            )}

            <div className="mt-6 pt-6 border-t border-champagne/10">
              <AccessRequestForm onApproved={() => verifyRole()} />
            </div>

            <button onClick={logout} className="mt-4 text-xs text-vanilla/50 hover:text-champagne uppercase tracking-widest">
              Abmelden
            </button>
          </div>
        </section>
      </>
    );
  }

  return (
    <>
      <Outlet />
      <AdminBottomNav />
    </>
  );
}

function AccessRequestForm({ onApproved }: { onApproved: () => void }) {
  const request = useServerFn(requestAdminAccess);
  const getMine = useServerFn(getMyAdminRequest);
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [mine, setMine] = useState<Awaited<ReturnType<typeof getMyAdminRequest>>["request"]>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    getMine()
      .then((r) => setMine(r.request))
      .finally(() => setLoaded(true));
  }, [getMine]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setSubmitting(true);
    try {
      const r = await request({ data: { message: message.trim() || undefined } });
      if (r.alreadyAdmin) {
        onApproved();
        return;
      }
      setMine(r.request);
      setMessage("");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Fehler beim Senden.");
    } finally {
      setSubmitting(false);
    }
  }

  if (!loaded) return <div className="text-xs text-vanilla/40">Lade…</div>;

  if (mine && mine.status === "pending") {
    return (
      <div className="text-left text-xs bg-anthracite/40 border border-champagne/15 p-4 space-y-2">
        <div className="text-champagne font-medium uppercase tracking-[0.2em]">
          Anfrage gesendet
        </div>
        <p className="text-vanilla/70 leading-relaxed">
          Deine Freischaltungsanfrage ist beim bestehenden Admin eingegangen.
          Du wirst per E-Mail benachrichtigt, sobald entschieden wurde.
        </p>
        <div className="text-vanilla/45">
          Gesendet:{" "}
          {format(new Date(mine.created_at), "dd.MM.yyyy HH:mm", { locale: de })}
        </div>
      </div>
    );
  }

  if (mine && mine.status === "approved") {
    return (
      <div className="text-left text-xs bg-green-900/30 border border-green-700/40 p-4">
        <div className="text-green-300 font-medium uppercase tracking-[0.2em] mb-1">
          Freigeschaltet
        </div>
        <p className="text-vanilla/75">
          Deine Anfrage wurde angenommen. Lade die Seite neu, um das Dashboard zu sehen.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="text-left space-y-3">
      <label className="eyebrow block">Freischaltung anfragen</label>
      <textarea
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        placeholder="Kurze Nachricht an den bestehenden Admin (optional)"
        className="input-luxe !py-2 min-h-[80px] resize-y w-full"
        maxLength={1000}
      />
      {mine?.status === "rejected" && (
        <div className="text-xs text-bordeaux">
          Deine letzte Anfrage wurde abgelehnt. Du kannst eine neue senden.
        </div>
      )}
      {err && <div className="text-xs text-destructive">{err}</div>}
      <button type="submit" disabled={submitting} className="btn-outline-gold w-full">
        <UserPlus size={14} /> {submitting ? "Wird gesendet…" : "Anfrage senden"}
      </button>
    </form>
  );
}
