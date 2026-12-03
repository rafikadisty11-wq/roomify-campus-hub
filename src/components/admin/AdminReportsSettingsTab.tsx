import { useServerFn } from "@tanstack/react-start";
import { Download } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { adminUpdateSettingsFn } from "@/lib/roomify.functions";
import { buildCsv, formatTimeShort, timeToMinutes } from "@/lib/roomify-rules";
import type { AdminBookingRow } from "./AdminBookingsTab";

export function AdminReportsTab({ bookings }: { bookings: AdminBookingRow[] }) {
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const scoped = useMemo(() => {
    return bookings.filter((b) => {
      if (fromDate && b.booking_date < fromDate) return false;
      if (toDate && b.booking_date > toDate) return false;
      return true;
    });
  }, [bookings, fromDate, toDate]);

  const stats = useMemo(() => {
    let approved = 0;
    let rejected = 0;
    let cancelled = 0;
    let totalMinutes = 0;
    const byMonth = new Map<string, number>();
    const byRoom = new Map<string, number>();
    const byCat = new Map<string, number>();

    for (const b of scoped) {
      if (b.status === "disetujui" || b.status === "selesai") {
        approved++;
        totalMinutes += Math.max(0, timeToMinutes(b.end_time) - timeToMinutes(b.start_time));
      } else if (b.status === "ditolak") rejected++;
      else if (b.status === "dibatalkan") cancelled++;

      const month = b.booking_date.slice(0, 7);
      byMonth.set(month, (byMonth.get(month) ?? 0) + 1);
      const roomName = b.rooms?.name ?? "Lainnya";
      byRoom.set(roomName, (byRoom.get(roomName) ?? 0) + 1);
      const cat = b.rooms?.category ?? "Lainnya";
      byCat.set(cat, (byCat.get(cat) ?? 0) + 1);
    }

    return {
      approved,
      rejected,
      cancelled,
      totalHours: Math.round((totalMinutes / 60) * 10) / 10,
      monthlyData: [...byMonth.entries()]
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([bulan, jumlah]) => ({ bulan, jumlah })),
      topRooms: [...byRoom.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6),
      categories: [...byCat.entries()].sort((a, b) => b[1] - a[1]),
    };
  }, [scoped]);

  function downloadCsv() {
    const csv = buildCsv(
      ["Tanggal", "Mulai", "Selesai", "Ruangan", "Kategori", "Kegiatan", "Jenis Pemohon", "Peserta", "Status"],
      scoped.map((b) => [
        b.booking_date,
        formatTimeShort(b.start_time),
        formatTimeShort(b.end_time),
        b.rooms?.name ?? "-",
        b.rooms?.category ?? "-",
        b.activity_name,
        b.requester_type,
        b.participants,
        b.status,
      ]),
    );
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `laporan-roomify-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="flex flex-wrap items-end justify-between gap-3 pt-5">
          <div className="flex flex-wrap gap-3">
            <div>
              <Label>Dari Tanggal</Label>
              <Input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="mt-1" />
            </div>
            <div>
              <Label>Sampai Tanggal</Label>
              <Input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="mt-1" />
            </div>
          </div>
          <Button onClick={downloadCsv}>
            <Download className="mr-1.5 h-4 w-4" />
            Unduh Laporan CSV
          </Button>
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="pt-5">
            <p className="text-xs text-muted-foreground">Total Jam Penggunaan</p>
            <p className="mt-1 text-2xl font-bold text-primary">{stats.totalHours} jam</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <p className="text-xs text-muted-foreground">Disetujui / Selesai</p>
            <p className="mt-1 text-2xl font-bold text-status-available">{stats.approved}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <p className="text-xs text-muted-foreground">Ditolak</p>
            <p className="mt-1 text-2xl font-bold text-status-booked">{stats.rejected}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <p className="text-xs text-muted-foreground">Dibatalkan</p>
            <p className="mt-1 text-2xl font-bold text-status-maintenance">{stats.cancelled}</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Jumlah Peminjaman per Bulan</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            {stats.monthlyData.length === 0 ? (
              <p className="text-sm text-muted-foreground">Belum ada data pada periode ini.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.monthlyData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="bulan" fontSize={12} />
                  <YAxis allowDecimals={false} fontSize={12} />
                  <Tooltip />
                  <Bar dataKey="jumlah" fill="var(--color-primary)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Ruangan Terpopuler &amp; Statistik Kategori</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div>
              <p className="text-xs font-semibold uppercase text-muted-foreground">Ruangan Paling Sering Digunakan</p>
              <ul className="mt-2 space-y-1.5">
                {stats.topRooms.length === 0 ? (
                  <li className="text-muted-foreground">Belum ada data.</li>
                ) : (
                  stats.topRooms.map(([name, count]) => (
                    <li key={name} className="flex justify-between">
                      <span>{name}</span>
                      <strong>{count} pengajuan</strong>
                    </li>
                  ))
                )}
              </ul>
            </div>
            <div className="border-t border-border pt-3">
              <p className="text-xs font-semibold uppercase text-muted-foreground">Berdasarkan Kategori</p>
              <ul className="mt-2 space-y-1.5">
                {stats.categories.map(([cat, count]) => (
                  <li key={cat} className="flex justify-between">
                    <span>{cat}</span>
                    <strong>{count}</strong>
                  </li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export function AdminSettingsTab({
  settings,
  auditLogs,
  onRefresh,
}: {
  settings: {
    default_open_time: string;
    default_close_time: string;
    max_duration_minutes: number;
    buffer_minutes: number;
    min_lead_hours: number;
    holidays: string[];
    cancellation_policy: string;
  } | null;
  auditLogs: Array<{ id: string; action: string; entity: string | null; created_at: string }>;
  onRefresh: () => void;
}) {
  const updateSettings = useServerFn(adminUpdateSettingsFn);
  const [openTime, setOpenTime] = useState(formatTimeShort(settings?.default_open_time ?? "07:00"));
  const [closeTime, setCloseTime] = useState(formatTimeShort(settings?.default_close_time ?? "21:00"));
  const [maxDuration, setMaxDuration] = useState(String(settings?.max_duration_minutes ?? 480));
  const [buffer, setBuffer] = useState(String(settings?.buffer_minutes ?? 15));
  const [leadHours, setLeadHours] = useState(String(settings?.min_lead_hours ?? 24));
  const [holidaysText, setHolidaysText] = useState((settings?.holidays ?? []).join(", "));
  const [policy, setPolicy] = useState(settings?.cancellation_policy ?? "");
  const [saving, setSaving] = useState(false);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const holidays = holidaysText
        .split(",")
        .map((s) => s.trim())
        .filter((s) => /^\d{4}-\d{2}-\d{2}$/.test(s));
      const res = await updateSettings({
        data: {
          default_open_time: openTime,
          default_close_time: closeTime,
          max_duration_minutes: Number(maxDuration),
          buffer_minutes: Number(buffer),
          min_lead_hours: Number(leadHours),
          holidays,
          cancellation_policy: policy,
        },
      });
      if (!res.ok) toast.error(res.error);
      else {
        toast.success("Pengaturan kebijakan berhasil disimpan.");
        onRefresh();
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Kebijakan Peminjaman Ruangan</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Jam Operasional Mulai</Label>
                <Input type="time" value={openTime} onChange={(e) => setOpenTime(e.target.value)} className="mt-1" />
              </div>
              <div>
                <Label>Jam Operasional Selesai</Label>
                <Input type="time" value={closeTime} onChange={(e) => setCloseTime(e.target.value)} className="mt-1" />
              </div>
              <div>
                <Label>Durasi Maksimal (menit)</Label>
                <Input type="number" min={30} value={maxDuration} onChange={(e) => setMaxDuration(e.target.value)} className="mt-1" />
              </div>
              <div>
                <Label>Jeda Antar Peminjaman (menit)</Label>
                <Input type="number" min={0} value={buffer} onChange={(e) => setBuffer(e.target.value)} className="mt-1" />
              </div>
              <div className="col-span-2">
                <Label>Batas Minimal Pengajuan Sebelum Penggunaan (jam)</Label>
                <Input type="number" min={0} value={leadHours} onChange={(e) => setLeadHours(e.target.value)} className="mt-1" />
              </div>
              <div className="col-span-2">
                <Label>Hari Libur Kampus (YYYY-MM-DD, pisahkan koma)</Label>
                <Input value={holidaysText} onChange={(e) => setHolidaysText(e.target.value)} placeholder="2026-12-25, 2027-01-01" className="mt-1" />
              </div>
              <div className="col-span-2">
                <Label>Ketentuan Pembatalan</Label>
                <Textarea rows={3} value={policy} onChange={(e) => setPolicy(e.target.value)} className="mt-1" />
              </div>
            </div>
            <Button type="submit" disabled={saving}>
              {saving ? "Menyimpan..." : "Simpan Pengaturan"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Audit Log Aktivitas Pengelola</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="max-h-96 space-y-2 overflow-y-auto text-xs">
            {auditLogs.length === 0 ? (
              <p className="text-muted-foreground">Belum ada log aktivitas.</p>
            ) : (
              auditLogs.map((log) => (
                <div key={log.id} className="flex items-center justify-between rounded border border-border px-3 py-2">
                  <span>
                    <strong className="uppercase text-primary">{log.action}</strong>{" "}
                    {log.entity ? `· ${log.entity}` : ""}
                  </span>
                  <span className="text-muted-foreground">
                    {new Date(log.created_at).toLocaleString("id-ID")}
                  </span>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}