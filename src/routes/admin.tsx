import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  BarChart3,
  Building2,
  Calendar,
  ClipboardList,
  DoorOpen,
  LayoutDashboard,
  LogOut,
  Settings,
  ShieldCheck,
  Wrench,
} from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { AdminBookingsTab, type AdminBookingRow } from "@/components/admin/AdminBookingsTab";
import { AdminCalendarTab } from "@/components/admin/AdminCalendarTab";
import { AdminReportsTab, AdminSettingsTab } from "@/components/admin/AdminReportsSettingsTab";
import { AdminMaintenanceTab, AdminRoomsTab, type AdminRoomRow } from "@/components/admin/AdminRoomsMaintTab";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { adminLogAuthEventFn, checkAdminRoleFn, getAdminDataFn } from "@/lib/roomify.functions";

export const Route = createFileRoute("/admin")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Portal Pengelola — ROOMIFY" },
      { name: "description", content: "Dashboard pengelolaan ruangan dan persetujuan peminjaman ROOMIFY." },
      { property: "og:title", content: "Portal Pengelola — ROOMIFY" },
      { property: "og:description", content: "Login khusus pengelola ruangan kampus ROOMIFY." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AdminPortalPage,
});

type AdminTab = "dashboard" | "pengajuan" | "kalender" | "ruangan" | "pemeliharaan" | "laporan" | "pengaturan";

const MENU_ITEMS: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard }> = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "pengajuan", label: "Pengajuan", icon: ClipboardList },
  { id: "kalender", label: "Kalender", icon: Calendar },
  { id: "ruangan", label: "Data Ruangan", icon: DoorOpen },
  { id: "pemeliharaan", label: "Pemeliharaan", icon: Wrench },
  { id: "laporan", label: "Laporan", icon: BarChart3 },
  { id: "pengaturan", label: "Pengaturan", icon: Settings },
];

const INACTIVITY_MS = 30 * 60 * 1000;

function AdminPortalPage() {
  const queryClient = useQueryClient();
  const checkAdminRole = useServerFn(checkAdminRoleFn);
  const logAuthEvent = useServerFn(adminLogAuthEventFn);

  const [authState, setAuthState] = useState<"loading" | "guest" | "denied" | "admin">("loading");
  const [userEmail, setUserEmail] = useState<string>("");
  const [tab, setTab] = useState<AdminTab>("dashboard");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockUntil, setLockUntil] = useState(0);

  const verifySession = useCallback(async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) {
      setAuthState("guest");
      return;
    }
    setUserEmail(data.user.email ?? "");
    try {
      const res = await checkAdminRole();
      setAuthState(res.isAdmin ? "admin" : "denied");
    } catch {
      setAuthState("denied");
    }
  }, [checkAdminRole]);

  useEffect(() => {
    verifySession();
  }, [verifySession]);

  const handleSignOut = useCallback(async () => {
    try {
      if (authState === "admin") {
        await logAuthEvent({ data: { action: "logout" } });
      }
    } catch {
      // ignore audit failure on logout
    }
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    setAuthState("guest");
    toast.info("Sesi pengelola telah berakhir.");
  }, [authState, logAuthEvent, queryClient]);

  useEffect(() => {
    if (authState !== "admin") return;
    let timer = window.setTimeout(() => {
      void handleSignOut();
    }, INACTIVITY_MS);
    const reset = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        void handleSignOut();
      }, INACTIVITY_MS);
    };
    const events = ["mousemove", "keydown", "click", "scroll"];
    events.forEach((ev) => window.addEventListener(ev, reset));
    return () => {
      window.clearTimeout(timer);
      events.forEach((ev) => window.removeEventListener(ev, reset));
    };
  }, [authState, handleSignOut]);

  const { data: adminData, refetch } = useQuery({
    queryKey: ["admin-dashboard"],
    queryFn: () => getAdminDataFn(),
    enabled: authState === "admin",
  });

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    if (Date.now() < lockUntil) {
      setLoginError("Terlalu banyak percobaan login gagal. Tunggu 1 menit sebelum mencoba lagi.");
      return;
    }
    setSubmitting(true);
    setLoginError(null);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) {
        const nextFails = failedAttempts + 1;
        setFailedAttempts(nextFails);
        if (nextFails >= 5) {
          setLockUntil(Date.now() + 60_000);
          setFailedAttempts(0);
        }
        setLoginError("Email atau kata sandi pengelola tidak valid.");
        return;
      }
      const roleRes = await checkAdminRole();
      if (!roleRes.isAdmin) {
        await supabase.auth.signOut();
        setLoginError("Akun ini tidak terdaftar sebagai pengelola ROOMIFY.");
        return;
      }
      await logAuthEvent({ data: { action: "login" } });
      setUserEmail(email.trim());
      setPassword("");
      setAuthState("admin");
      toast.success("Berhasil masuk ke Portal Pengelola.");
    } catch {
      setLoginError("Gagal memverifikasi login. Silakan coba lagi.");
    } finally {
      setSubmitting(false);
    }
  }

  if (authState === "loading") {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground">
        Memeriksa sesi pengelola...
      </div>
    );
  }

  if (authState !== "admin") {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-12">
        <div className="w-full max-w-md space-y-6">
          <div className="text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <ShieldCheck className="h-6 w-6" />
            </div>
            <h1 className="mt-4 text-2xl font-bold tracking-tight text-foreground">
              Portal Pengelola ROOMIFY
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Login khusus admin pengelola ruangan kampus. Tidak ada registrasi publik.
            </p>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Masuk Pengelola</CardTitle>
              <CardDescription>
                Gunakan akun pengelola resmi yang telah dikonfigurasi oleh pemilik sistem.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleLogin} className="space-y-4">
                {loginError && (
                  <div
                    role="alert"
                    className="rounded-lg border border-destructive/30 bg-status-booked-bg p-3 text-sm text-status-booked"
                  >
                    {loginError}
                  </div>
                )}
                {authState === "denied" && !loginError && (
                  <div className="rounded-lg border border-destructive/30 bg-status-booked-bg p-3 text-sm text-status-booked">
                    Akun yang masuk tidak memiliki hak akses admin.
                  </div>
                )}
                <div>
                  <Label htmlFor="admin-email">Email Pengelola</Label>
                  <Input
                    id="admin-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@kampus.ac.id"
                    className="mt-1.5"
                  />
                </div>
                <div>
                  <Label htmlFor="admin-password">Kata Sandi</Label>
                  <Input
                    id="admin-password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="mt-1.5"
                  />
                </div>
                <Button type="submit" className="w-full" disabled={submitting}>
                  {submitting ? "Memverifikasi..." : "Masuk Dashboard"}
                </Button>
              </form>
            </CardContent>
          </Card>

          <div className="text-center">
            <Link to="/" className="text-sm font-medium text-primary hover:underline">
              ← Kembali ke Portal Pengguna Publik
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const rooms = (adminData?.rooms ?? []) as AdminRoomRow[];
  const bookings = (adminData?.bookings ?? []) as AdminBookingRow[];
  const maintenances = adminData?.maintenances ?? [];
  const today = new Date().toISOString().slice(0, 10);
  const activeMaintRooms = new Set(
    maintenances.filter((m) => today >= m.start_date && today <= m.end_date).map((m) => m.room_id),
  );

  async function refreshData() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["public-catalog"] }),
      queryClient.invalidateQueries({ queryKey: ["public-schedule"] }),
      refetch(),
    ]);
  }

  const metrics = [
    { label: "Total Ruangan", value: rooms.length },
    { label: "Ruangan Aktif", value: rooms.filter((r) => r.is_active).length },
    { label: "Total Pengajuan", value: bookings.length },
    { label: "Menunggu Persetujuan", value: bookings.filter((b) => b.status === "menunggu").length },
    { label: "Disetujui", value: bookings.filter((b) => b.status === "disetujui").length },
    { label: "Ditolak", value: bookings.filter((b) => b.status === "ditolak").length },
    { label: "Dibatalkan", value: bookings.filter((b) => b.status === "dibatalkan").length },
    { label: "Dalam Pemeliharaan", value: activeMaintRooms.size },
  ];

  return (
    <div className="flex min-h-screen bg-background">
      <aside className="hidden w-64 shrink-0 flex-col bg-sidebar text-sidebar-foreground md:flex">
        <div className="flex h-16 items-center gap-2.5 border-b border-sidebar-border px-5">
          <Building2 className="h-5 w-5" />
          <span className="text-lg font-bold tracking-tight">ROOMIFY Admin</span>
        </div>
        <nav className="flex-1 space-y-1 p-3">
          {MENU_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                  tab === item.id
                    ? "bg-sidebar-accent text-sidebar-accent-foreground"
                    : "text-sidebar-foreground/80 hover:bg-sidebar-accent/60"
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </button>
            );
          })}
        </nav>
        <div className="border-t border-sidebar-border p-4 text-xs">
          <p className="truncate text-sidebar-foreground/70">{userEmail}</p>
          <div className="mt-3 flex gap-2">
            <Button asChild size="sm" variant="secondary" className="flex-1">
              <Link to="/">Portal Publik</Link>
            </Button>
            <Button size="sm" variant="ghost" onClick={handleSignOut} title="Keluar">
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b border-border bg-card px-4 py-3 sm:flex sm:flex-wrap sm:justify-between sm:px-6">
          <h1 className="min-w-0 truncate text-lg font-bold text-foreground">
            {MENU_ITEMS.find((m) => m.id === tab)?.label}
          </h1>
          <div className="flex items-center gap-2 md:hidden">
            <select
              value={tab}
              onChange={(e) => setTab(e.target.value as AdminTab)}
              className="h-9 rounded-md border border-input bg-background px-2 text-sm"
            >
              {MENU_ITEMS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
            <Button size="sm" variant="outline" onClick={handleSignOut}>
              Keluar
            </Button>
          </div>
        </header>

        <main className="min-w-0 flex-1 p-4 sm:p-6">
          {tab === "dashboard" && (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {metrics.map((m) => (
                  <Card key={m.label}>
                    <CardContent className="pt-5">
                      <p className="text-xs font-medium text-muted-foreground">{m.label}</p>
                      <p className="mt-1.5 text-3xl font-bold text-primary">{m.value}</p>
                    </CardContent>
                  </Card>
                ))}
              </div>
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <div>
                    <CardTitle className="text-base">Pengajuan Menunggu Persetujuan</CardTitle>
                    <CardDescription>
                      Semua peminjaman wajib diperiksa dan disetujui secara manual.
                    </CardDescription>
                  </div>
                  <Button size="sm" onClick={() => setTab("pengajuan")}>
                    Kelola Semua Pengajuan
                  </Button>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  {bookings.filter((b) => b.status === "menunggu").slice(0, 5).length === 0 ? (
                    <p className="text-muted-foreground">Tidak ada pengajuan yang menunggu saat ini.</p>
                  ) : (
                    bookings
                      .filter((b) => b.status === "menunggu")
                      .slice(0, 5)
                      .map((b) => (
                        <div
                          key={b.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3"
                        >
                          <div>
                            <p className="font-semibold">{b.activity_name}</p>
                            <p className="text-xs text-muted-foreground">
                              {b.full_name} · {b.rooms?.name} · {b.booking_date}
                            </p>
                          </div>
                          <Button size="sm" variant="outline" onClick={() => setTab("pengajuan")}>
                            Periksa
                          </Button>
                        </div>
                      ))
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          {tab === "pengajuan" && (
            <AdminBookingsTab bookings={bookings} rooms={rooms} onRefresh={() => void refreshData()} />
          )}
          {tab === "kalender" && (
            <AdminCalendarTab bookings={bookings} rooms={rooms} maintenances={maintenances} />
          )}
          {tab === "ruangan" && <AdminRoomsTab rooms={rooms} onRefresh={() => void refreshData()} />}
          {tab === "pemeliharaan" && (
            <AdminMaintenanceTab
              rooms={rooms}
              maintenances={maintenances}
              onRefresh={() => void refreshData()}
            />
          )}
          {tab === "laporan" && <AdminReportsTab bookings={bookings} />}
          {tab === "pengaturan" && (
            <AdminSettingsTab
              settings={adminData?.settings ?? null}
              auditLogs={adminData?.auditLogs ?? []}
              onRefresh={() => void refreshData()}
            />
          )}
        </main>
      </div>
    </div>
  );
}