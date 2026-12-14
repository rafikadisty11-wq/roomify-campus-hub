import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { History, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { adminSetBookingStatusFn, getBookingHistoryFn } from "@/lib/roomify.functions";
import {
  formatDateId,
  formatTimeShort,
  REQUESTER_LABELS,
  STATUS_META,
  type BookingStatus,
  type RequesterType,
} from "@/lib/roomify-rules";

export interface AdminBookingRow {
  id: string;
  ticket_hint: string;
  requester_type: RequesterType;
  full_name: string;
  nim: string | null;
  faculty: string | null;
  study_program: string | null;
  cohort: string | null;
  work_unit: string | null;
  organization_name: string | null;
  activity_name: string;
  purpose: string;
  room_id: string;
  participants: number;
  booking_date: string;
  start_time: string;
  end_time: string;
  status: BookingStatus;
  admin_note: string | null;
  applicant_note: string | null;
  created_at: string;
  rooms: { name: string; category: string; location: string; capacity: number } | null;
}

interface Props {
  bookings: AdminBookingRow[];
  rooms: Array<{ id: string; name: string }>;
  onRefresh: () => void;
}

export function AdminBookingsTab({ bookings, rooms, onRefresh }: Props) {
  const queryClient = useQueryClient();
  const setStatus = useServerFn(adminSetBookingStatusFn);
  const fetchHistory = useServerFn(getBookingHistoryFn);

  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [roomFilter, setRoomFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateFilter, setDateFilter] = useState("");

  const [selected, setSelected] = useState<AdminBookingRow | null>(null);
  const [applicantNote, setApplicantNote] = useState("");
  const [adminNote, setAdminNote] = useState("");
  const [history, setHistory] = useState<
    Array<{
      id: string;
      from_status: string | null;
      to_status: string;
      note: string | null;
      created_at: string;
    }>
  >([]);
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return bookings.filter((b) => {
      if (typeFilter !== "all" && b.requester_type !== typeFilter) return false;
      if (roomFilter !== "all" && b.room_id !== roomFilter) return false;
      if (statusFilter !== "all" && b.status !== statusFilter) return false;
      if (dateFilter && b.booking_date !== dateFilter) return false;
      if (q) {
        const hay =
          `${b.ticket_hint} ${b.full_name} ${b.nim ?? ""} ${b.activity_name} ${b.organization_name ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [bookings, dateFilter, query, roomFilter, statusFilter, typeFilter]);

  async function openDetail(b: AdminBookingRow) {
    setSelected(b);
    setApplicantNote(b.applicant_note ?? "");
    setAdminNote(b.admin_note ?? "");
    setHistory([]);
    try {
      const rows = await fetchHistory({ data: { bookingId: b.id } });
      setHistory(rows);
    } catch {
      setHistory([]);
    }
  }

  async function updateStatus(status: BookingStatus) {
    if (!selected) return;
    if ((status === "ditolak" || status === "perlu_perbaikan") && applicantNote.trim().length < 3) {
      toast.error(
        status === "ditolak"
          ? "Isi alasan penolakan pada kolom Catatan untuk Pemohon terlebih dahulu."
          : "Jelaskan bagian yang harus diperbaiki pada kolom Catatan untuk Pemohon.",
      );
      return;
    }
    setSaving(true);
    try {
      const res = await setStatus({
        data: {
          bookingId: selected.id,
          status,
          applicantNote: applicantNote.trim(),
          adminNote: adminNote.trim(),
        },
      });
      if (!res.ok) {
        toast.error(res.error);
      } else {
        toast.success(`Status pengajuan diubah menjadi ${STATUS_META[status].label}.`);
        setSelected(null);
        await queryClient.invalidateQueries({ queryKey: ["public-schedule"] });
        onRefresh();
      }
    } catch {
      toast.error("Gagal memperbarui status pengajuan.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="grid gap-3 pt-5 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Cari nama, NIM, akhiran nomor..."
              className="pl-9"
            />
          </div>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="h-10 rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="all">Semua Pemohon</option>
            {(Object.keys(REQUESTER_LABELS) as RequesterType[]).map((t) => (
              <option key={t} value={t}>
                {REQUESTER_LABELS[t]}
              </option>
            ))}
          </select>
          <select
            value={roomFilter}
            onChange={(e) => setRoomFilter(e.target.value)}
            className="h-10 rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="all">Semua Ruangan</option>
            {rooms.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-10 rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="all">Semua Status</option>
            {(Object.keys(STATUS_META) as BookingStatus[]).map((s) => (
              <option key={s} value={s}>
                {STATUS_META[s].label}
              </option>
            ))}
          </select>
          <Input type="date" value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} />
        </CardContent>
      </Card>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-muted/50 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Kode</th>
                <th className="px-4 py-3">Pemohon</th>
                <th className="px-4 py-3">Kegiatan &amp; Ruangan</th>
                <th className="px-4 py-3">Jadwal</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">
                    Belum ada pengajuan yang sesuai filter.
                  </td>
                </tr>
              ) : (
                filtered.map((b) => (
                  <tr key={b.id} className="hover:bg-muted/30">
                    <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                      RMF-…{b.ticket_hint}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-foreground">{b.full_name}</p>
                      <p className="text-xs text-muted-foreground">
                        {REQUESTER_LABELS[b.requester_type]}
                        {b.nim ? ` · NIM ${b.nim}` : ""}
                        {b.organization_name ? ` · ${b.organization_name}` : ""}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-foreground">{b.activity_name}</p>
                      <p className="text-xs text-muted-foreground">
                        {b.rooms?.name ?? "-"} · {b.participants} peserta
                      </p>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <p className="font-medium">{b.booking_date}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatTimeShort(b.start_time)}–{formatTimeShort(b.end_time)}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${STATUS_META[b.status].className}`}
                      >
                        {STATUS_META[b.status].label}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button size="sm" variant="outline" onClick={() => openDetail(b)}>
                        Periksa
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Dialog open={Boolean(selected)} onOpenChange={(v) => !v && setSelected(null)}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle>{selected.activity_name}</DialogTitle>
                <DialogDescription>
                  Kode akhiran RMF-…{selected.ticket_hint} · Diajukan{" "}
                  {new Date(selected.created_at).toLocaleString("id-ID")}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 text-sm">
                <div className="grid gap-3 rounded-lg border border-border bg-secondary/40 p-4 sm:grid-cols-2">
                  <div>
                    <p className="text-xs text-muted-foreground">Pemohon</p>
                    <p className="font-medium">{selected.full_name}</p>
                    <p className="text-xs text-muted-foreground">
                      {REQUESTER_LABELS[selected.requester_type]}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Detail Identitas</p>
                    <p className="font-medium">
                      {selected.requester_type === "mahasiswa"
                        ? `NIM ${selected.nim} · ${selected.faculty} / ${selected.study_program} (${selected.cohort})`
                        : selected.requester_type === "dosen"
                          ? selected.faculty
                          : selected.requester_type === "staf"
                            ? selected.work_unit
                            : selected.organization_name}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Ruangan &amp; Peserta</p>
                    <p className="font-medium">
                      {selected.rooms?.name} ({selected.participants} / {selected.rooms?.capacity}{" "}
                      org)
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Jadwal</p>
                    <p className="font-medium">
                      {formatDateId(selected.booking_date)} · {formatTimeShort(selected.start_time)}
                      –{formatTimeShort(selected.end_time)}
                    </p>
                  </div>
                  <div className="sm:col-span-2">
                    <p className="text-xs text-muted-foreground">Tujuan Peminjaman</p>
                    <p>{selected.purpose}</p>
                  </div>
                </div>

                <div>
                  <Label htmlFor="applicant-note">
                    Catatan untuk Pemohon (wajib saat menolak atau meminta perbaikan)
                  </Label>
                  <Textarea
                    id="applicant-note"
                    rows={2}
                    value={applicantNote}
                    onChange={(e) => setApplicantNote(e.target.value)}
                    placeholder="Contoh: Perbaiki jumlah peserta dan jelaskan kebutuhan kegiatan, lalu hubungi pengelola untuk pemeriksaan ulang."
                    className="mt-1.5"
                  />
                </div>

                <div>
                  <Label htmlFor="admin-note">
                    Catatan Internal Admin (tidak tampil ke publik)
                  </Label>
                  <Textarea
                    id="admin-note"
                    rows={2}
                    value={adminNote}
                    onChange={(e) => setAdminNote(e.target.value)}
                    placeholder="Catatan internal pengelola..."
                    className="mt-1.5"
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button disabled={saving} onClick={() => updateStatus("disetujui")}>
                    Setujui Pengajuan
                  </Button>
                  <Button
                    variant="destructive"
                    disabled={saving}
                    onClick={() => updateStatus("ditolak")}
                  >
                    Tolak
                  </Button>
                  <Button
                    variant="outline"
                    disabled={saving}
                    onClick={() => updateStatus("perlu_perbaikan")}
                  >
                    Perlu Perbaikan
                  </Button>
                  <Button
                    variant="outline"
                    disabled={saving}
                    onClick={() => updateStatus("dibatalkan")}
                  >
                    Batalkan
                  </Button>
                  <Button
                    variant="secondary"
                    disabled={saving}
                    onClick={() => updateStatus("selesai")}
                  >
                    Tandai Selesai
                  </Button>
                </div>

                {history.length > 0 && (
                  <div className="border-t border-border pt-3">
                    <p className="flex items-center gap-1.5 text-xs font-semibold uppercase text-muted-foreground">
                      <History className="h-3.5 w-3.5" />
                      Riwayat Perubahan Status
                    </p>
                    <ul className="mt-2 space-y-1.5 text-xs">
                      {history.map((h) => (
                        <li
                          key={h.id}
                          className="flex justify-between gap-2 rounded bg-muted/40 px-3 py-1.5"
                        >
                          <span>
                            {h.from_status ? `${h.from_status} → ` : ""}
                            <strong>{h.to_status}</strong>
                            {h.note ? ` · ${h.note}` : ""}
                          </span>
                          <span className="text-muted-foreground">
                            {new Date(h.created_at).toLocaleString("id-ID")}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
