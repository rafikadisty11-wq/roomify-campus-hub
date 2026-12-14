import { queryOptions, useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CalendarDays, Clock, MapPin, Search, Users } from "lucide-react";
import { useMemo, useState } from "react";
import { PublicShell } from "@/components/PublicShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getPublicCatalogFn, getPublicScheduleFn } from "@/lib/roomify.functions";
import {
  formatDateId,
  formatTimeShort,
  getRoomAvailability,
  ROOM_CATEGORIES,
  type RoomAvailability,
} from "@/lib/roomify-rules";

const catalogQueryOptions = queryOptions({
  queryKey: ["public-catalog"],
  queryFn: () => getPublicCatalogFn(),
  staleTime: 0,
  refetchOnMount: "always",
  refetchOnWindowFocus: true,
  refetchInterval: 30_000,
});

export const Route = createFileRoute("/ruangan")({
  head: () => ({
    meta: [
      { title: "Cari Ruangan & Ketersediaan — ROOMIFY" },
      {
        name: "description",
        content:
          "Daftar ruangan kampus, filter kapasitas dan fasilitas, serta kalender ketersediaan real-time.",
      },
      { property: "og:title", content: "Cari Ruangan & Ketersediaan — ROOMIFY" },
      {
        property: "og:description",
        content: "Temukan ruangan kampus yang tersedia dan cek jadwal tanpa login.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(catalogQueryOptions),
  component: RuanganPage,
});

function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

const AVAIL_BADGE: Record<RoomAvailability, { label: string; className: string }> = {
  available: {
    label: "Tersedia",
    className: "bg-status-available-bg text-status-available border-status-available/30",
  },
  pending: {
    label: "Menunggu Persetujuan",
    className: "bg-status-pending-bg text-status-pending border-status-pending/30",
  },
  booked: {
    label: "Sudah Disetujui",
    className: "bg-status-booked-bg text-status-booked border-status-booked/30",
  },
  maintenance: {
    label: "Pemeliharaan / Tutup",
    className: "bg-status-maintenance-bg text-status-maintenance border-status-maintenance/30",
  },
  unavailable: {
    label: "Tidak Tersedia",
    className: "bg-status-maintenance-bg text-status-maintenance border-status-maintenance/30",
  },
};

function RuanganPage() {
  const { data: catalog } = useSuspenseQuery(catalogQueryOptions);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("Semua");
  const [locationFilter, setLocationFilter] = useState("");
  const [facilityFilter, setFacilityFilter] = useState("");
  const [minCapacity, setMinCapacity] = useState("");
  const [selectedDate, setSelectedDate] = useState(todayIso);
  const [startTime, setStartTime] = useState("08:00");
  const [endTime, setEndTime] = useState("10:00");
  const [viewMode, setViewMode] = useState<"daftar" | "kalender">("daftar");
  const [availabilityFilter, setAvailabilityFilter] = useState<"available" | "all">("available");

  const scheduleQuery = useQuery({
    queryKey: ["public-schedule", selectedDate],
    queryFn: () => getPublicScheduleFn({ data: { from: selectedDate, to: selectedDate } }),
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
    refetchInterval: 30_000,
  });
  const schedule = scheduleQuery.data ?? [];
  const scheduleReady = !scheduleQuery.isPending && !scheduleQuery.isError;

  const getRoomStatus = (roomId: string, isActive: boolean): RoomAvailability =>
    getRoomAvailability({
      roomId,
      roomActive: isActive,
      date: selectedDate,
      todayDate: todayIso(),
      startTime,
      endTime,
      roomOpenTime: catalog.rooms.find((room) => room.id === roomId)?.open_time ?? "00:00",
      roomCloseTime: catalog.rooms.find((room) => room.id === roomId)?.close_time ?? "00:00",
      holidays: catalog.settings?.holidays ?? [],
      bufferMinutes: catalog.settings?.buffer_minutes ?? 15,
      maintenances: catalog.maintenances,
      schedule,
    });

  const filteredRooms = useMemo(() => {
    const q = search.trim().toLowerCase();
    const loc = locationFilter.trim().toLowerCase();
    const fac = facilityFilter.trim().toLowerCase();
    const cap = Number(minCapacity) || 0;
    return catalog.rooms.filter((r) => {
      if (category !== "Semua" && r.category !== category) return false;
      if (cap > 0 && r.capacity < cap) return false;
      if (q && !`${r.name} ${r.category} ${r.location}`.toLowerCase().includes(q)) return false;
      if (loc && !r.location.toLowerCase().includes(loc)) return false;
      if (fac && !r.facilities.some((f) => f.toLowerCase().includes(fac))) return false;
      return true;
    });
  }, [catalog.rooms, category, facilityFilter, locationFilter, minCapacity, search]);

  const visibleRooms = filteredRooms.filter(
    (room) =>
      availabilityFilter === "all" || getRoomStatus(room.id, room.is_active) === "available",
  );

  return (
    <PublicShell>
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-foreground">
              Daftar Ruangan &amp; Cek Ketersediaan
            </h1>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Filter ruangan sesuai kebutuhan kegiatan dan periksa jadwal ketersediaan pada tanggal
              serta jam pilihan Anda.
            </p>
          </div>
          <div className="inline-flex rounded-lg border border-border bg-card p-1">
            <button
              type="button"
              onClick={() => setViewMode("daftar")}
              className={`rounded-md px-3.5 py-1.5 text-sm font-medium transition-colors ${
                viewMode === "daftar"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground"
              }`}
            >
              Daftar Ruangan
            </button>
            <button
              type="button"
              onClick={() => setViewMode("kalender")}
              className={`rounded-md px-3.5 py-1.5 text-sm font-medium transition-colors ${
                viewMode === "kalender"
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground"
              }`}
            >
              Kalender Ketersediaan
            </button>
          </div>
        </div>

        <Card className="mt-6">
          <CardContent className="grid gap-4 pt-6 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <Label htmlFor="search-room">Cari Nama / Lokasi</Label>
              <div className="relative mt-1.5">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  id="search-room"
                  value={search}
                  onChange={(e) => {
                    const value = e.target.value;
                    setSearch(value);
                    if (value.trim()) {
                      window.__lovableEvents?.track?.("project.room_search", {
                        query_length: value.trim().length,
                        category,
                        availability_filter: availabilityFilter,
                      });
                    }
                  }}
                  placeholder="Contoh: Auditorium, Gedung A"
                  className="pl-9"
                />
              </div>
            </div>
            <div>
              <Label htmlFor="cat-filter">Jenis Ruangan</Label>
              <select
                id="cat-filter"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="Semua">Semua Kategori</option>
                {ROOM_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label htmlFor="cap-filter">Kapasitas Minimal</Label>
              <Input
                id="cap-filter"
                type="number"
                min={0}
                value={minCapacity}
                onChange={(e) => setMinCapacity(e.target.value)}
                placeholder="Contoh: 30"
                className="mt-1.5"
              />
            </div>
            <div>
              <Label htmlFor="fac-filter">Fasilitas</Label>
              <Input
                id="fac-filter"
                value={facilityFilter}
                onChange={(e) => setFacilityFilter(e.target.value)}
                placeholder="Proyektor, AC, Sound..."
                className="mt-1.5"
              />
            </div>
            <div>
              <Label htmlFor="loc-filter">Gedung / Lokasi</Label>
              <Input
                id="loc-filter"
                value={locationFilter}
                onChange={(e) => setLocationFilter(e.target.value)}
                placeholder="Gedung A, Rektorat..."
                className="mt-1.5"
              />
            </div>
            <div>
              <Label htmlFor="date-filter">Tanggal Penggunaan</Label>
              <Input
                id="date-filter"
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="mt-1.5"
              />
            </div>
            <div>
              <Label htmlFor="start-filter">Jam Mulai</Label>
              <Input
                id="start-filter"
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="mt-1.5"
              />
            </div>
            <div>
              <Label htmlFor="end-filter">Jam Selesai</Label>
              <Input
                id="end-filter"
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="mt-1.5"
              />
            </div>
            <div>
              <Label htmlFor="availability-filter">Daftar yang Ditampilkan</Label>
              <select
                id="availability-filter"
                value={availabilityFilter}
                onChange={(e) => {
                  const value = e.target.value as "available" | "all";
                  setAvailabilityFilter(value);
                  window.__lovableEvents?.track?.("project.room_availability_filter_used", {
                    filter: value,
                    result_count:
                      value === "all"
                        ? filteredRooms.length
                        : filteredRooms.filter(
                            (room) => getRoomStatus(room.id, room.is_active) === "available",
                          ).length,
                  });
                }}
                className="mt-1.5 h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="available">Hanya yang Tersedia</option>
                <option value="all">Semua Status Ruangan</option>
              </select>
            </div>
          </CardContent>
        </Card>

        <p className="mt-3 text-xs text-muted-foreground">
          Ruangan yang sudah disetujui pada tanggal dan jam tersebut otomatis tidak masuk daftar
          tersedia, termasuk selama waktu jeda {catalog.settings?.buffer_minutes ?? 15} menit.
        </p>

        {scheduleQuery.isError && (
          <div
            role="alert"
            className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-status-booked-bg p-4 text-sm text-status-booked"
          >
            <span>
              Jadwal terbaru gagal dimuat. Pengajuan dinonaktifkan agar tidak menampilkan status
              yang keliru.
            </span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void scheduleQuery.refetch()}
            >
              Coba Muat Ulang
            </Button>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-3 text-xs">
          <span className="font-medium text-muted-foreground">Penanda Ketersediaan:</span>
          {(Object.keys(AVAIL_BADGE) as RoomAvailability[]).map((key) => (
            <span
              key={key}
              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-medium ${AVAIL_BADGE[key].className}`}
            >
              {AVAIL_BADGE[key].label}
            </span>
          ))}
        </div>

        {viewMode === "daftar" ? (
          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {visibleRooms.length === 0 ? (
              <p className="col-span-full rounded-xl border border-border bg-card p-10 text-center text-sm text-muted-foreground">
                {availabilityFilter === "available"
                  ? "Tidak ada ruangan yang tersedia pada tanggal dan jam tersebut. Coba ubah waktu atau pilih Semua Status Ruangan."
                  : "Tidak ada ruangan yang cocok dengan filter Anda."}
              </p>
            ) : (
              visibleRooms.map((room) => {
                const status = getRoomStatus(room.id, room.is_active);
                const badge = scheduleQuery.isPending
                  ? {
                      label: "Memeriksa Jadwal...",
                      className: "border-border bg-secondary text-secondary-foreground",
                    }
                  : scheduleQuery.isError
                    ? {
                        label: "Jadwal Belum Termuat",
                        className: "border-border bg-secondary text-secondary-foreground",
                      }
                    : AVAIL_BADGE[status];
                return (
                  <Card key={room.id} className="flex flex-col overflow-hidden">
                    <div className="relative h-44 w-full bg-muted">
                      {room.photo_url ? (
                        <img
                          src={room.photo_url}
                          alt={room.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
                          Foto belum tersedia
                        </div>
                      )}
                      <span
                        className={`absolute right-3 top-3 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                    </div>
                    <CardContent className="flex flex-1 flex-col p-5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wide text-primary">
                            {room.category}
                          </p>
                          <h2 className="mt-0.5 text-lg font-semibold text-foreground">
                            {room.name}
                          </h2>
                        </div>
                      </div>
                      <div className="mt-3 space-y-1.5 text-sm text-muted-foreground">
                        <p className="flex items-center gap-2">
                          <MapPin className="h-4 w-4 shrink-0 text-primary/70" />
                          {room.location}
                        </p>
                        <p className="flex items-center gap-2">
                          <Users className="h-4 w-4 shrink-0 text-primary/70" />
                          Kapasitas maks. {room.capacity} orang
                        </p>
                        <p className="flex items-center gap-2">
                          <Clock className="h-4 w-4 shrink-0 text-primary/70" />
                          Operasional {formatTimeShort(room.open_time)} –{" "}
                          {formatTimeShort(room.close_time)} WIB
                        </p>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {room.facilities.map((f) => (
                          <span
                            key={f}
                            className="rounded-md bg-secondary px-2 py-0.5 text-xs text-secondary-foreground"
                          >
                            {f}
                          </span>
                        ))}
                      </div>
                      <div className="mt-auto pt-5">
                        {scheduleReady && (status === "available" || status === "pending") ? (
                          <Button asChild className="w-full">
                            <Link
                              to="/ajukan"
                              search={{
                                roomId: room.id,
                                date: selectedDate,
                                start: startTime,
                                end: endTime,
                              }}
                            >
                              {status === "pending" ? "Tetap Ajukan" : "Ajukan Peminjaman"}
                            </Link>
                          </Button>
                        ) : (
                          <Button className="w-full" disabled>
                            {!scheduleReady
                              ? "Menunggu Jadwal Terbaru"
                              : status === "booked"
                                ? "Tidak Tersedia"
                                : "Tidak Dapat Diajukan"}
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              })
            )}
          </div>
        ) : (
          <Card className="mt-6">
            <CardContent className="p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <CalendarDays className="h-4 w-4 text-primary" />
                Jadwal Ketersediaan: {formatDateId(selectedDate)}
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                Identitas peminjam disembunyikan demi privasi. Slot kuning berarti ada pengajuan
                menunggu persetujuan admin dan belum menjadi jadwal resmi.
              </p>
              <div className="mt-4 divide-y divide-border">
                {filteredRooms.map((room) => {
                  const maint = catalog.maintenances.find(
                    (m) =>
                      m.room_id === room.id &&
                      selectedDate >= m.start_date &&
                      selectedDate <= m.end_date,
                  );
                  const slots = schedule
                    .filter((s) => s.room_id === room.id)
                    .sort((a, b) => a.start_time.localeCompare(b.start_time));
                  const status = getRoomStatus(room.id, room.is_active);
                  return (
                    <div
                      key={room.id}
                      className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-52">
                        <p className="font-semibold text-foreground">{room.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {room.location} · Maks. {room.capacity} org ·{" "}
                          {formatTimeShort(room.open_time)}–{formatTimeShort(room.close_time)}
                        </p>
                      </div>
                      <div className="flex flex-1 flex-wrap gap-2">
                        {!room.is_active || maint ? (
                          <span className="rounded-md border border-status-maintenance/30 bg-status-maintenance-bg px-3 py-1 text-xs font-medium text-status-maintenance">
                            {maint
                              ? `Pemeliharaan / Tutup (${maint.reason ?? "Dijadwalkan"})`
                              : "Tidak Beroperasi"}
                          </span>
                        ) : status === "unavailable" ? (
                          <span className="rounded-md border border-status-maintenance/30 bg-status-maintenance-bg px-3 py-1 text-xs font-medium text-status-maintenance">
                            Tanggal / jam di luar ketentuan peminjaman
                          </span>
                        ) : slots.length === 0 ? (
                          <span className="rounded-md border border-status-available/30 bg-status-available-bg px-3 py-1 text-xs font-medium text-status-available">
                            Tersedia sepanjang jam operasional
                          </span>
                        ) : (
                          slots.map((slot, idx) => (
                            <span
                              key={`${slot.start_time}-${idx}`}
                              className={`rounded-md border px-3 py-1 text-xs font-medium ${
                                slot.status === "disetujui"
                                  ? "border-status-booked/30 bg-status-booked-bg text-status-booked"
                                  : "border-status-pending/30 bg-status-pending-bg text-status-pending"
                              }`}
                            >
                              {formatTimeShort(slot.start_time)}–{formatTimeShort(slot.end_time)} ·{" "}
                              {slot.status === "disetujui" ? "Disetujui" : "Menunggu Persetujuan"}
                            </span>
                          ))
                        )}
                      </div>
                      {scheduleReady && (status === "available" || status === "pending") ? (
                        <Button asChild size="sm" variant="outline">
                          <Link
                            to="/ajukan"
                            search={{
                              roomId: room.id,
                              date: selectedDate,
                              start: startTime,
                              end: endTime,
                            }}
                          >
                            {status === "pending" ? "Tetap Ajukan" : "Pilih"}
                          </Link>
                        </Button>
                      ) : (
                        <Button size="sm" variant="outline" disabled>
                          {status === "booked" ? "Tidak Tersedia" : "Tidak Dapat Dipilih"}
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </PublicShell>
  );
}
