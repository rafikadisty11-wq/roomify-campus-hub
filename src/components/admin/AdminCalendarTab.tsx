import { useMemo, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { formatTimeShort, ROOM_CATEGORIES } from "@/lib/roomify-rules";
import type { AdminBookingRow } from "./AdminBookingsTab";

interface Props {
  bookings: AdminBookingRow[];
  rooms: Array<{ id: string; name: string; category: string; is_active: boolean }>;
  maintenances: Array<{
    id: string;
    room_id: string;
    kind: string;
    start_date: string;
    end_date: string;
    reason: string | null;
    rooms: { name: string } | null;
  }>;
}

function addDays(iso: string, days: number): string {
  const [y = 2026, m = 1, d = 1] = iso.split("-").map(Number);
  const dt = new Date(y, m - 1, d + days);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
}

export function AdminCalendarTab({ bookings, rooms, maintenances }: Props) {
  const today = new Date().toISOString().slice(0, 10);
  const [mode, setMode] = useState<"harian" | "mingguan" | "bulanan">("mingguan");
  const [anchorDate, setAnchorDate] = useState(today);
  const [roomFilter, setRoomFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");

  const range = useMemo(() => {
    if (mode === "harian") return { from: anchorDate, to: anchorDate, days: [anchorDate] };
    if (mode === "mingguan") {
      const days = Array.from({ length: 7 }, (_, i) => addDays(anchorDate, i));
      return { from: days[0]!, to: days[6]!, days };
    }
    const prefix = anchorDate.slice(0, 7);
    const [y = 2026, m = 1] = prefix.split("-").map(Number);
    const total = new Date(y, m, 0).getDate();
    const days = Array.from(
      { length: total },
      (_, i) => `${prefix}-${String(i + 1).padStart(2, "0")}`,
    );
    return { from: days[0]!, to: days[days.length - 1]!, days };
  }, [anchorDate, mode]);

  const roomIds = useMemo(() => {
    return new Set(
      rooms
        .filter((r) => (roomFilter === "all" || r.id === roomFilter) && (categoryFilter === "all" || r.category === categoryFilter))
        .map((r) => r.id),
    );
  }, [categoryFilter, roomFilter, rooms]);

  const activeBookings = useMemo(
    () =>
      bookings.filter(
        (b) =>
          roomIds.has(b.room_id) &&
          (b.status === "menunggu" || b.status === "disetujui") &&
          b.booking_date >= range.from &&
          b.booking_date <= range.to,
      ),
    [bookings, range.from, range.to, roomIds],
  );

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="flex flex-wrap items-center gap-3 pt-5">
          <div className="inline-flex rounded-lg border border-border p-1">
            {(["harian", "mingguan", "bulanan"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`rounded-md px-3 py-1 text-xs font-semibold capitalize ${
                  mode === m ? "bg-primary text-primary-foreground" : "text-muted-foreground"
                }`}
              >
                {m}
              </button>
            ))}
          </div>
          <Input
            type="date"
            value={anchorDate}
            onChange={(e) => setAnchorDate(e.target.value)}
            className="w-44"
          />
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-10 rounded-md border border-input bg-background px-3 text-sm"
          >
            <option value="all">Semua Kategori</option>
            {ROOM_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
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
        </CardContent>
      </Card>

      <div className={mode === "bulanan" ? "grid gap-3 sm:grid-cols-2 lg:grid-cols-4" : "space-y-3"}>
        {range.days.map((day) => {
          const dayBookings = activeBookings
            .filter((b) => b.booking_date === day)
            .sort((a, b) => a.start_time.localeCompare(b.start_time));
          const dayMaint = maintenances.filter(
            (m) => roomIds.has(m.room_id) && day >= m.start_date && day <= m.end_date,
          );
          return (
            <Card key={day}>
              <CardContent className="p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-primary">{day}</p>
                {dayBookings.length === 0 && dayMaint.length === 0 ? (
                  <p className="mt-2 text-xs text-muted-foreground">Tidak ada jadwal.</p>
                ) : (
                  <div className="mt-2 space-y-1.5">
                    {dayMaint.map((m) => (
                      <div
                        key={m.id}
                        className="rounded-md border border-status-maintenance/30 bg-status-maintenance-bg px-2.5 py-1.5 text-xs text-status-maintenance"
                      >
                        <strong>{m.rooms?.name}</strong> · Pemeliharaan ({m.reason ?? m.kind})
                      </div>
                    ))}
                    {dayBookings.map((b) => (
                      <div
                        key={b.id}
                        className={`rounded-md border px-2.5 py-1.5 text-xs ${
                          b.status === "disetujui"
                            ? "border-status-booked/30 bg-status-booked-bg text-status-booked"
                            : "border-status-pending/30 bg-status-pending-bg text-status-pending"
                        }`}
                      >
                        <p className="font-semibold">
                          {formatTimeShort(b.start_time)}–{formatTimeShort(b.end_time)} ·{" "}
                          {b.rooms?.name}
                        </p>
                        <p className="truncate">
                          {b.activity_name} ({b.full_name})
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}