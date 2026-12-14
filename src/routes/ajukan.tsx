import { queryOptions, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2, Copy, Printer, ShieldAlert } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { PublicShell } from "@/components/PublicShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { getPublicCatalogFn, getPublicScheduleFn, submitBookingFn } from "@/lib/roomify.functions";
import {
  bookingFormSchema,
  formatDateId,
  formatTimeShort,
  getRoomAvailability,
  mapServerError,
  REQUESTER_LABELS,
  validateBookingRules,
  type RequesterType,
} from "@/lib/roomify-rules";

const catalogQueryOptions = queryOptions({
  queryKey: ["public-catalog"],
  queryFn: () => getPublicCatalogFn(),
  staleTime: 0,
  refetchOnMount: "always",
  refetchOnWindowFocus: true,
  refetchInterval: 30_000,
});

const searchSchema = z.object({
  roomId: z.string().optional(),
  date: z.string().optional(),
  start: z.string().optional(),
  end: z.string().optional(),
});

export const Route = createFileRoute("/ajukan")({
  validateSearch: (search) => searchSchema.parse(search),
  head: () => ({
    meta: [
      { title: "Ajukan Peminjaman Ruangan — ROOMIFY" },
      {
        name: "description",
        content:
          "Formulir pengajuan peminjaman ruangan kampus tanpa login untuk mahasiswa, dosen, staf, dan organisasi.",
      },
      { property: "og:title", content: "Ajukan Peminjaman Ruangan — ROOMIFY" },
      {
        property: "og:description",
        content: "Ajukan peminjaman ruangan kampus secara online di ROOMIFY.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(catalogQueryOptions),
  component: AjukanPage,
});

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function tomorrowIso(): string {
  const d = new Date(Date.now() + 2 * 86400_000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function AjukanPage() {
  const queryClient = useQueryClient();
  const { data: catalog } = useSuspenseQuery(catalogQueryOptions);
  const search = Route.useSearch();
  const submitBooking = useServerFn(submitBookingFn);
  const activeRooms = catalog.rooms.filter((r) => r.is_active);

  const [requesterType, setRequesterType] = useState<RequesterType>("mahasiswa");
  const [fullName, setFullName] = useState("");
  const [nim, setNim] = useState("");
  const [faculty, setFaculty] = useState("");
  const [studyProgram, setStudyProgram] = useState("");
  const [cohort, setCohort] = useState("");
  const [workUnit, setWorkUnit] = useState("");
  const [organizationName, setOrganizationName] = useState("");
  const [activityName, setActivityName] = useState("");
  const [purpose, setPurpose] = useState("");
  const [roomId, setRoomId] = useState(search.roomId ?? activeRooms[0]?.id ?? "");
  const [participants, setParticipants] = useState("20");
  const [bookingDate, setBookingDate] = useState(search.date ?? tomorrowIso());
  const [startTime, setStartTime] = useState(search.start ?? "09:00");
  const [endTime, setEndTime] = useState(search.end ?? "11:00");
  const [website, setWebsite] = useState("");
  const [step, setStep] = useState<"form" | "review" | "done">("form");
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [ticketCode, setTicketCode] = useState<string | null>(null);

  const selectedRoom = catalog.rooms.find((r) => r.id === roomId);
  const scheduleQuery = useQuery({
    queryKey: ["public-schedule", bookingDate],
    queryFn: () => getPublicScheduleFn({ data: { from: bookingDate, to: bookingDate } }),
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
    refetchInterval: 30_000,
  });
  const schedule = scheduleQuery.data ?? [];
  const selectedAvailability = selectedRoom
    ? getRoomAvailability({
        roomId: selectedRoom.id,
        roomActive: selectedRoom.is_active,
        date: bookingDate,
        todayDate: todayIso(),
        startTime,
        endTime,
        roomOpenTime: selectedRoom.open_time,
        roomCloseTime: selectedRoom.close_time,
        holidays: catalog.settings?.holidays ?? [],
        bufferMinutes: catalog.settings?.buffer_minutes ?? 15,
        maintenances: catalog.maintenances,
        schedule,
      })
    : "maintenance";

  const buildPayload = () => ({
    requester_type: requesterType,
    full_name: fullName,
    nim: requesterType === "mahasiswa" ? nim : undefined,
    faculty: requesterType === "mahasiswa" || requesterType === "dosen" ? faculty : undefined,
    study_program: requesterType === "mahasiswa" ? studyProgram : undefined,
    cohort: requesterType === "mahasiswa" ? cohort : undefined,
    work_unit: requesterType === "staf" ? workUnit : undefined,
    organization_name: requesterType === "organisasi" ? organizationName : undefined,
    activity_name: activityName,
    purpose,
    room_id: roomId,
    participants: Number(participants),
    booking_date: bookingDate,
    start_time: startTime,
    end_time: endTime,
    website,
  });

  function handleReview(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    const parsed = bookingFormSchema.safeParse(buildPayload());
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "Periksa kembali isian formulir Anda.");
      return;
    }
    if (scheduleQuery.isPending) {
      setFormError("Jadwal terbaru sedang diperiksa. Tunggu sebentar lalu coba kembali.");
      return;
    }
    if (scheduleQuery.isError) {
      setFormError("Jadwal terbaru gagal dimuat. Muat ulang jadwal sebelum melanjutkan pengajuan.");
      return;
    }
    if (!selectedRoom) {
      setFormError(mapServerError("ROOM_UNAVAILABLE"));
      return;
    }
    if (selectedRoom) {
      const ruleError = validateBookingRules({
        bookingDate,
        todayDate: todayIso(),
        startTime,
        endTime,
        participants: Number(participants),
        roomCapacity: selectedRoom.capacity,
        roomOpenTime: selectedRoom.open_time,
        roomCloseTime: selectedRoom.close_time,
        roomActive: selectedRoom.is_active,
        maxDurationMinutes: catalog.settings?.max_duration_minutes ?? 480,
        holidays: catalog.settings?.holidays ?? [],
        maintenanceRanges: catalog.maintenances.filter((m) => m.room_id === selectedRoom.id),
        approvedSlots: schedule.filter(
          (slot) => slot.room_id === selectedRoom.id && slot.status === "disetujui",
        ),
        bufferMinutes: catalog.settings?.buffer_minutes ?? 15,
      });
      if (ruleError) {
        setFormError(mapServerError(ruleError));
        return;
      }
    }
    setStep("review");
  }

  async function handleConfirmSubmit() {
    setSubmitting(true);
    setFormError(null);
    try {
      const res = await submitBooking({ data: buildPayload() });
      if (!res.ok) {
        setFormError(res.error);
        setStep("form");
      } else {
        setTicketCode(res.ticketCode);
        setStep("done");
        window.__lovableEvents?.track?.("project.booking_request_submitted", {
          requester_type: requesterType,
          room_category: selectedRoom?.category ?? "unknown",
          participants: Number(participants),
        });
        await queryClient.invalidateQueries({ queryKey: ["public-schedule"] });
        toast.success("Pengajuan peminjaman berhasil dikirim!");
      }
    } catch {
      setFormError("Gagal mengirim pengajuan. Silakan coba lagi.");
      setStep("form");
    } finally {
      setSubmitting(false);
    }
  }

  async function copyTicket() {
    if (!ticketCode) return;
    await navigator.clipboard.writeText(ticketCode);
    toast.success("Nomor pengajuan disalin ke clipboard.");
  }

  return (
    <PublicShell>
      <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
        <div className="no-print">
          <h1 className="text-3xl font-bold tracking-tight text-foreground">
            Formulir Peminjaman Ruangan
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Tidak perlu membuat akun atau login. Semua pengajuan akan diverifikasi oleh pengelola
            sebelum disetujui.
          </p>
        </div>

        {step === "form" && (
          <form onSubmit={handleReview} className="mt-6 space-y-6">
            {formError && (
              <div
                role="alert"
                className="rounded-lg border border-destructive/30 bg-status-booked-bg p-4 text-sm text-status-booked"
              >
                {formError}
              </div>
            )}

            <input
              type="text"
              name="website"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              tabIndex={-1}
              autoComplete="off"
              className="hidden"
              aria-hidden="true"
            />

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">1. Identitas Pemohon</CardTitle>
                <CardDescription>
                  Pilih peran Anda — formulir otomatis menyesuaikan kolom yang dibutuhkan tanpa
                  meminta email, nomor telepon, atau password.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {(Object.keys(REQUESTER_LABELS) as RequesterType[]).map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setRequesterType(type)}
                      className={`rounded-lg border px-3 py-2.5 text-left text-xs font-semibold transition-colors sm:text-sm ${
                        requesterType === type
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-background text-foreground hover:bg-muted"
                      }`}
                    >
                      {type === "staf"
                        ? "Staf / Tendik"
                        : type === "organisasi"
                          ? "Organisasi"
                          : REQUESTER_LABELS[type]}
                    </button>
                  ))}
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  {requesterType === "organisasi" && (
                    <div className="sm:col-span-2">
                      <Label htmlFor="org-name">Nama Organisasi Kampus</Label>
                      <Input
                        id="org-name"
                        required
                        value={organizationName}
                        onChange={(e) => setOrganizationName(e.target.value)}
                        placeholder="Contoh: BEM Fakultas Ekonomi"
                        className="mt-1.5"
                      />
                    </div>
                  )}

                  <div className={requesterType === "organisasi" ? "sm:col-span-2" : ""}>
                    <Label htmlFor="full-name">
                      {requesterType === "organisasi" ? "Nama Penanggung Jawab" : "Nama Lengkap"}
                    </Label>
                    <Input
                      id="full-name"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Nama lengkap sesuai identitas kampus"
                      className="mt-1.5"
                    />
                  </div>

                  {requesterType === "mahasiswa" && (
                    <>
                      <div>
                        <Label htmlFor="nim">NIM</Label>
                        <Input
                          id="nim"
                          required
                          value={nim}
                          onChange={(e) => setNim(e.target.value)}
                          placeholder="Contoh: 230410012"
                          className="mt-1.5"
                        />
                      </div>
                      <div>
                        <Label htmlFor="faculty">Fakultas</Label>
                        <Input
                          id="faculty"
                          required
                          value={faculty}
                          onChange={(e) => setFaculty(e.target.value)}
                          placeholder="Contoh: Fakultas Ekonomi dan Bisnis"
                          className="mt-1.5"
                        />
                      </div>
                      <div>
                        <Label htmlFor="study-program">Jurusan / Program Studi</Label>
                        <Input
                          id="study-program"
                          required
                          value={studyProgram}
                          onChange={(e) => setStudyProgram(e.target.value)}
                          placeholder="Contoh: Manajemen"
                          className="mt-1.5"
                        />
                      </div>
                      <div>
                        <Label htmlFor="cohort">Angkatan</Label>
                        <Input
                          id="cohort"
                          required
                          value={cohort}
                          onChange={(e) => setCohort(e.target.value)}
                          placeholder="Contoh: 2024"
                          className="mt-1.5"
                        />
                      </div>
                    </>
                  )}

                  {requesterType === "dosen" && (
                    <div>
                      <Label htmlFor="dosen-faculty">Fakultas atau Unit Kerja</Label>
                      <Input
                        id="dosen-faculty"
                        required
                        value={faculty}
                        onChange={(e) => setFaculty(e.target.value)}
                        placeholder="Contoh: Fakultas Teknik"
                        className="mt-1.5"
                      />
                    </div>
                  )}

                  {requesterType === "staf" && (
                    <div>
                      <Label htmlFor="work-unit">Unit Kerja</Label>
                      <Input
                        id="work-unit"
                        required
                        value={workUnit}
                        onChange={(e) => setWorkUnit(e.target.value)}
                        placeholder="Contoh: Bagian Akademik & Kemahasiswaan"
                        className="mt-1.5"
                      />
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">2. Detail Kegiatan &amp; Jadwal</CardTitle>
                <CardDescription>
                  Pilih ruangan dan waktu sesuai jam operasional. Pengajuan minimal{" "}
                  {catalog.settings?.min_lead_hours ?? 24} jam sebelum penggunaan.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <Label htmlFor="activity-name">Nama Kegiatan</Label>
                  <Input
                    id="activity-name"
                    required
                    value={activityName}
                    onChange={(e) => setActivityName(e.target.value)}
                    placeholder="Contoh: Rapat Koordinasi Panitia Seminar"
                    className="mt-1.5"
                  />
                </div>
                <div className="sm:col-span-2">
                  <Label htmlFor="purpose">Tujuan Peminjaman</Label>
                  <Textarea
                    id="purpose"
                    required
                    rows={3}
                    value={purpose}
                    onChange={(e) => setPurpose(e.target.value)}
                    placeholder="Jelaskan secara singkat agenda dan kebutuhan penggunaan ruangan"
                    className="mt-1.5"
                  />
                </div>
                <div>
                  <Label htmlFor="room-select">Ruangan yang Dipilih</Label>
                  <select
                    id="room-select"
                    required
                    value={roomId}
                    onChange={(e) => setRoomId(e.target.value)}
                    className="mt-1.5 h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  >
                    {activeRooms.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} (Maks. {r.capacity} org · {formatTimeShort(r.open_time)}–
                        {formatTimeShort(r.close_time)})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <Label htmlFor="participants">
                    Jumlah Peserta {selectedRoom ? `(Maks. ${selectedRoom.capacity})` : ""}
                  </Label>
                  <Input
                    id="participants"
                    type="number"
                    min={1}
                    max={selectedRoom?.capacity ?? 1000}
                    required
                    value={participants}
                    onChange={(e) => setParticipants(e.target.value)}
                    className="mt-1.5"
                  />
                </div>
                <div>
                  <Label htmlFor="booking-date">Tanggal Peminjaman</Label>
                  <Input
                    id="booking-date"
                    type="date"
                    required
                    value={bookingDate}
                    onChange={(e) => setBookingDate(e.target.value)}
                    className="mt-1.5"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="start-time">Jam Mulai</Label>
                    <Input
                      id="start-time"
                      type="time"
                      required
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      className="mt-1.5"
                    />
                  </div>
                  <div>
                    <Label htmlFor="end-time">Jam Selesai</Label>
                    <Input
                      id="end-time"
                      type="time"
                      required
                      value={endTime}
                      onChange={(e) => setEndTime(e.target.value)}
                      className="mt-1.5"
                    />
                  </div>
                </div>
                <div className="sm:col-span-2">
                  {scheduleQuery.isPending ? (
                    <p className="rounded-lg border border-border bg-secondary/40 p-3 text-sm text-muted-foreground">
                      Sedang memeriksa jadwal terbaru ruangan...
                    </p>
                  ) : scheduleQuery.isError ? (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-status-booked-bg p-3 text-sm text-status-booked">
                      <span>Jadwal gagal diperiksa. Pengajuan belum dapat dilanjutkan.</span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => void scheduleQuery.refetch()}
                      >
                        Muat Ulang Jadwal
                      </Button>
                    </div>
                  ) : selectedAvailability === "booked" ? (
                    <p
                      role="alert"
                      className="rounded-lg border border-status-booked/30 bg-status-booked-bg p-3 text-sm text-status-booked"
                    >
                      Ruangan ini sudah disetujui untuk jadwal yang bertabrakan, termasuk waktu
                      jeda. Silakan pilih ruangan, tanggal, atau jam lain.
                    </p>
                  ) : selectedAvailability === "maintenance" ? (
                    <p
                      role="alert"
                      className="rounded-lg border border-status-maintenance/30 bg-status-maintenance-bg p-3 text-sm text-status-maintenance"
                    >
                      Ruangan tidak beroperasi atau sedang dalam pemeliharaan pada tanggal ini.
                    </p>
                  ) : selectedAvailability === "unavailable" ? (
                    <p
                      role="alert"
                      className="rounded-lg border border-status-maintenance/30 bg-status-maintenance-bg p-3 text-sm text-status-maintenance"
                    >
                      Tanggal atau jam tidak valid, merupakan hari libur, atau berada di luar jam
                      operasional ruangan.
                    </p>
                  ) : selectedAvailability === "pending" ? (
                    <p className="rounded-lg border border-status-pending/30 bg-status-pending-bg p-3 text-sm text-status-pending">
                      Ada pengajuan lain yang menunggu persetujuan pada jam ini. Anda tetap dapat
                      mengajukan, tetapi pengelola hanya dapat menyetujui satu jadwal yang tidak
                      bertabrakan.
                    </p>
                  ) : (
                    <p className="rounded-lg border border-status-available/30 bg-status-available-bg p-3 text-sm text-status-available">
                      Ruangan tersedia pada tanggal dan jam pilihan Anda.
                    </p>
                  )}
                </div>
              </CardContent>
            </Card>

            <div className="flex justify-end">
              <Button type="submit" size="lg" disabled={scheduleQuery.isPending}>
                {scheduleQuery.isPending ? "Memeriksa Jadwal..." : "Periksa Ringkasan Pengajuan"}
              </Button>
            </div>
          </form>
        )}

        {step === "review" && (
          <Card className="mt-6">
            <CardHeader>
              <CardTitle>Ringkasan Pengajuan</CardTitle>
              <CardDescription>
                Periksa kembali seluruh data berikut sebelum mengirim pengajuan ke pengelola.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <dl className="grid gap-3 rounded-lg border border-border bg-secondary/40 p-4 sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-muted-foreground">Jenis Pemohon</dt>
                  <dd className="font-medium">{REQUESTER_LABELS[requesterType]}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">
                    {requesterType === "organisasi" ? "Penanggung Jawab" : "Nama Lengkap"}
                  </dt>
                  <dd className="font-medium">{fullName}</dd>
                </div>
                {requesterType === "mahasiswa" && (
                  <>
                    <div>
                      <dt className="text-xs text-muted-foreground">NIM</dt>
                      <dd className="font-medium">{nim}</dd>
                    </div>
                    <div>
                      <dt className="text-xs text-muted-foreground">Fakultas / Prodi / Angkatan</dt>
                      <dd className="font-medium">
                        {faculty} · {studyProgram} ({cohort})
                      </dd>
                    </div>
                  </>
                )}
                {requesterType === "dosen" && (
                  <div>
                    <dt className="text-xs text-muted-foreground">Fakultas / Unit Kerja</dt>
                    <dd className="font-medium">{faculty}</dd>
                  </div>
                )}
                {requesterType === "staf" && (
                  <div>
                    <dt className="text-xs text-muted-foreground">Unit Kerja</dt>
                    <dd className="font-medium">{workUnit}</dd>
                  </div>
                )}
                {requesterType === "organisasi" && (
                  <div>
                    <dt className="text-xs text-muted-foreground">Organisasi</dt>
                    <dd className="font-medium">{organizationName}</dd>
                  </div>
                )}
                <div>
                  <dt className="text-xs text-muted-foreground">Ruangan</dt>
                  <dd className="font-medium">{selectedRoom?.name}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Jumlah Peserta</dt>
                  <dd className="font-medium">{participants} orang</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Tanggal</dt>
                  <dd className="font-medium">{formatDateId(bookingDate)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Waktu</dt>
                  <dd className="font-medium">
                    {startTime} – {endTime} WIB
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs text-muted-foreground">Nama Kegiatan</dt>
                  <dd className="font-medium">{activityName}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="text-xs text-muted-foreground">Tujuan Peminjaman</dt>
                  <dd className="font-medium">{purpose}</dd>
                </div>
              </dl>

              <div className="flex flex-wrap justify-between gap-3 pt-2">
                <Button type="button" variant="outline" onClick={() => setStep("form")}>
                  Ubah Data
                </Button>
                <Button type="button" disabled={submitting} onClick={handleConfirmSubmit}>
                  {submitting ? "Mengirim Pengajuan..." : "Kirim Pengajuan Sekarang"}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        {step === "done" && ticketCode && (
          <Card className="mt-6 border-primary/30">
            <CardHeader className="text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-status-available-bg text-status-available">
                <CheckCircle2 className="h-7 w-7" />
              </div>
              <CardTitle className="mt-3 text-2xl">Pengajuan Berhasil Dikirim</CardTitle>
              <CardDescription>Bukti Pengajuan Peminjaman Ruangan — ROOMIFY</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="rounded-xl border-2 border-dashed border-primary/40 bg-accent/50 p-5 text-center">
                <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                  Nomor Pengajuan Anda
                </p>
                <p
                  data-testid="ticket-code"
                  className="mt-2 break-all font-mono text-lg font-bold text-primary sm:text-xl"
                >
                  {ticketCode}
                </p>
                <div className="no-print mt-4 flex flex-wrap justify-center gap-2">
                  <Button type="button" size="sm" onClick={copyTicket}>
                    <Copy className="mr-1.5 h-4 w-4" />
                    Salin Nomor Pengajuan
                  </Button>
                  <Button type="button" size="sm" variant="outline" onClick={() => window.print()}>
                    <Printer className="mr-1.5 h-4 w-4" />
                    Cetak / Simpan Bukti
                  </Button>
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-lg border border-status-pending/30 bg-status-pending-bg p-4 text-sm text-status-pending">
                <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />
                <p>
                  <strong>Simpan nomor pengajuan ini dengan aman.</strong> Nomor ini adalah
                  satu-satunya kunci untuk mengecek status persetujuan Anda. Pengajuan saat ini
                  berstatus <strong>Menunggu Persetujuan</strong> dan belum menjadi booking resmi.
                </p>
              </div>

              <div className="grid gap-2 rounded-lg border border-border p-4 text-sm sm:grid-cols-2">
                <div>
                  <span className="text-xs text-muted-foreground">Kegiatan:</span>
                  <p className="font-medium">{activityName}</p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">Ruangan:</span>
                  <p className="font-medium">{selectedRoom?.name}</p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">Tanggal:</span>
                  <p className="font-medium">{formatDateId(bookingDate)}</p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">Waktu:</span>
                  <p className="font-medium">
                    {startTime} – {endTime} WIB
                  </p>
                </div>
              </div>

              <div className="no-print flex flex-wrap justify-center gap-3 pt-2">
                <Button asChild variant="outline">
                  <Link to="/cek-status">Buka Halaman Cek Status</Link>
                </Button>
                <Button asChild>
                  <Link to="/">Kembali ke Beranda</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </PublicShell>
  );
}
