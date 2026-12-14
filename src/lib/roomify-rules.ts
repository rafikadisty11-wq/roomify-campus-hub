import { z } from "zod";

export const ROOM_CATEGORIES = [
  "Ruang Kelas",
  "Ruang Rapat",
  "Aula",
  "Auditorium",
  "Laboratorium",
  "Ruang Seminar",
  "Lainnya",
] as const;

export type BookingStatus =
  "menunggu" | "disetujui" | "ditolak" | "dibatalkan" | "selesai" | "perlu_perbaikan";

export type RequesterType = "mahasiswa" | "dosen" | "staf" | "organisasi";

export const REQUESTER_LABELS: Record<RequesterType, string> = {
  mahasiswa: "Mahasiswa",
  dosen: "Dosen",
  staf: "Tenaga Kependidikan / Staf",
  organisasi: "Perwakilan Organisasi Kampus",
};

export const STATUS_META: Record<BookingStatus, { label: string; className: string }> = {
  menunggu: {
    label: "Menunggu Persetujuan",
    className: "bg-status-pending-bg text-status-pending border-status-pending/30",
  },
  disetujui: {
    label: "Disetujui",
    className: "bg-status-available-bg text-status-available border-status-available/30",
  },
  ditolak: {
    label: "Ditolak",
    className: "bg-status-booked-bg text-status-booked border-status-booked/30",
  },
  dibatalkan: {
    label: "Dibatalkan",
    className: "bg-status-maintenance-bg text-status-maintenance border-status-maintenance/30",
  },
  selesai: {
    label: "Selesai",
    className: "bg-secondary text-secondary-foreground border-border",
  },
  perlu_perbaikan: {
    label: "Perlu Perbaikan",
    className: "bg-status-pending-bg text-status-pending border-status-pending/30",
  },
};

export const ERROR_MESSAGES: Record<string, string> = {
  ROOM_UNAVAILABLE: "Ruangan sedang tidak aktif atau tidak ditemukan.",
  DATE_PAST: "Tanggal peminjaman tidak boleh berada di masa lalu.",
  LEAD_TIME: "Pengajuan belum memenuhi batas waktu minimal sebelum penggunaan.",
  TIME_ORDER: "Jam selesai harus lebih besar dari jam mulai.",
  OUTSIDE_HOURS: "Jam peminjaman berada di luar jam operasional ruangan.",
  TOO_LONG: "Durasi peminjaman melebihi batas maksimal yang ditetapkan.",
  OVER_CAPACITY: "Jumlah peserta melebihi kapasitas maksimal ruangan.",
  HOLIDAY: "Tanggal yang dipilih merupakan hari libur kampus.",
  MAINTENANCE: "Ruangan sedang dalam jadwal pemeliharaan atau ditutup sementara.",
  SLOT_TAKEN: "Slot waktu tersebut sudah disetujui untuk peminjaman lain (termasuk waktu jeda).",
  NOTE_REQUIRED: "Catatan untuk pemohon wajib diisi saat menolak atau meminta perbaikan pengajuan.",
  MAINTENANCE_CONFLICT: "Masih ada peminjaman yang disetujui pada rentang tanggal ini. Batalkan atau ubah jadwal peminjaman tersebut terlebih dahulu.",
  INVALID_DATE_RANGE: "Tanggal selesai harus sama atau setelah tanggal mulai.",
  RATE_LIMITED: "Terlalu banyak percobaan. Silakan tunggu beberapa menit lalu coba lagi.",
  FORBIDDEN: "Anda tidak memiliki izin pengelola untuk tindakan ini.",
  NOT_FOUND: "Data pengajuan tidak ditemukan.",
};

export function mapServerError(raw: string): string {
  for (const [code, msg] of Object.entries(ERROR_MESSAGES)) {
    if (raw.includes(code)) return msg;
  }
  return "Terjadi kesalahan saat memproses permintaan. Silakan periksa data Anda.";
}

export function timeToMinutes(t: string): number {
  const [h = "0", m = "0"] = t.split(":");
  return Number(h) * 60 + Number(m);
}

export function formatTimeShort(t: string): string {
  return t.slice(0, 5);
}

export function formatDateId(dateStr: string): string {
  const parts = dateStr.split("-");
  if (parts.length !== 3) return dateStr;
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  return d.toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export interface BookingRuleInput {
  bookingDate: string;
  todayDate: string;
  startTime: string;
  endTime: string;
  participants: number;
  roomCapacity: number;
  roomOpenTime: string;
  roomCloseTime: string;
  roomActive: boolean;
  maxDurationMinutes: number;
  holidays: string[];
  maintenanceRanges: Array<{ start_date: string; end_date: string }>;
  approvedSlots: Array<{ start_time: string; end_time: string }>;
  bufferMinutes: number;
}

export type RoomAvailability = "available" | "pending" | "booked" | "maintenance" | "unavailable";

export interface RoomAvailabilityInput {
  roomId: string;
  roomActive: boolean;
  date: string;
  todayDate: string;
  startTime: string;
  endTime: string;
  roomOpenTime: string;
  roomCloseTime: string;
  holidays: string[];
  bufferMinutes: number;
  maintenances: Array<{ room_id: string; start_date: string; end_date: string }>;
  schedule: Array<{
    room_id: string;
    start_time: string;
    end_time: string;
    status: BookingStatus;
  }>;
}

export function getRoomAvailability(input: RoomAvailabilityInput): RoomAvailability {
  if (!input.roomActive) return "maintenance";
  const start = timeToMinutes(input.startTime);
  const end = timeToMinutes(input.endTime);
  if (
    input.date < input.todayDate ||
    input.holidays.includes(input.date) ||
    end <= start ||
    start < timeToMinutes(input.roomOpenTime) ||
    end > timeToMinutes(input.roomCloseTime)
  ) {
    return "unavailable";
  }
  if (
    input.maintenances.some(
      (m) => m.room_id === input.roomId && input.date >= m.start_date && input.date <= m.end_date,
    )
  ) {
    return "maintenance";
  }

  const overlapping = input.schedule.filter((slot) => {
    if (slot.room_id !== input.roomId) return false;
    if (slot.status !== "disetujui" && slot.status !== "menunggu") return false;
    return (
      timeToMinutes(slot.start_time) < end + input.bufferMinutes &&
      timeToMinutes(slot.end_time) + input.bufferMinutes > start
    );
  });

  if (overlapping.some((slot) => slot.status === "disetujui")) return "booked";
  if (overlapping.some((slot) => slot.status === "menunggu")) return "pending";
  return "available";
}

export function validateBookingRules(input: BookingRuleInput): string | null {
  if (!input.roomActive) return "ROOM_UNAVAILABLE";
  if (input.bookingDate < input.todayDate) return "DATE_PAST";
  const startM = timeToMinutes(input.startTime);
  const endM = timeToMinutes(input.endTime);
  if (endM <= startM) return "TIME_ORDER";
  if (startM < timeToMinutes(input.roomOpenTime) || endM > timeToMinutes(input.roomCloseTime)) {
    return "OUTSIDE_HOURS";
  }
  if (endM - startM > input.maxDurationMinutes) return "TOO_LONG";
  if (input.participants <= 0 || input.participants > input.roomCapacity) return "OVER_CAPACITY";
  if (input.holidays.includes(input.bookingDate)) return "HOLIDAY";
  if (
    input.maintenanceRanges.some(
      (m) => input.bookingDate >= m.start_date && input.bookingDate <= m.end_date,
    )
  ) {
    return "MAINTENANCE";
  }
  for (const slot of input.approvedSlots) {
    const s = timeToMinutes(slot.start_time);
    const e = timeToMinutes(slot.end_time);
    if (s < endM + input.bufferMinutes && e + input.bufferMinutes > startM) {
      return "SLOT_TAKEN";
    }
  }
  return null;
}

export const bookingFormSchema = z
  .object({
    requester_type: z.enum(["mahasiswa", "dosen", "staf", "organisasi"]),
    full_name: z.string().trim().min(2, "Nama lengkap wajib diisi").max(120),
    nim: z.string().trim().max(40).optional(),
    faculty: z.string().trim().max(120).optional(),
    study_program: z.string().trim().max(120).optional(),
    cohort: z.string().trim().max(20).optional(),
    work_unit: z.string().trim().max(120).optional(),
    organization_name: z.string().trim().max(120).optional(),
    activity_name: z.string().trim().min(3, "Nama kegiatan wajib diisi").max(160),
    purpose: z.string().trim().min(5, "Tujuan peminjaman wajib diisi").max(600),
    room_id: z.string().uuid("Pilih ruangan yang valid"),
    participants: z.coerce.number().int().min(1, "Minimal 1 peserta").max(10000),
    booking_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal tidak valid"),
    start_time: z.string().regex(/^\d{2}:\d{2}$/, "Format jam mulai tidak valid"),
    end_time: z.string().regex(/^\d{2}:\d{2}$/, "Format jam selesai tidak valid"),
    website: z.string().max(0).optional(), // honeypot anti-spam
  })
  .superRefine((val, ctx) => {
    if (val.requester_type === "mahasiswa") {
      if (!val.nim || val.nim.length < 3)
        ctx.addIssue({ code: "custom", path: ["nim"], message: "NIM wajib diisi" });
      if (!val.faculty)
        ctx.addIssue({ code: "custom", path: ["faculty"], message: "Fakultas wajib diisi" });
      if (!val.study_program)
        ctx.addIssue({
          code: "custom",
          path: ["study_program"],
          message: "Program studi wajib diisi",
        });
      if (!val.cohort)
        ctx.addIssue({ code: "custom", path: ["cohort"], message: "Angkatan wajib diisi" });
    } else if (val.requester_type === "dosen") {
      if (!val.faculty)
        ctx.addIssue({
          code: "custom",
          path: ["faculty"],
          message: "Fakultas / unit kerja wajib diisi",
        });
    } else if (val.requester_type === "staf") {
      if (!val.work_unit)
        ctx.addIssue({ code: "custom", path: ["work_unit"], message: "Unit kerja wajib diisi" });
    } else if (val.requester_type === "organisasi") {
      if (!val.organization_name)
        ctx.addIssue({
          code: "custom",
          path: ["organization_name"],
          message: "Nama organisasi wajib diisi",
        });
    }
    if (timeToMinutes(val.end_time) <= timeToMinutes(val.start_time)) {
      ctx.addIssue({
        code: "custom",
        path: ["end_time"],
        message: "Jam selesai harus lebih besar dari jam mulai",
      });
    }
  });

export const adminStatusInputSchema = z
  .object({
    bookingId: z.string().uuid(),
    status: z.enum(["menunggu", "disetujui", "ditolak", "dibatalkan", "selesai", "perlu_perbaikan"]),
    applicantNote: z.string().trim().max(500).optional(),
    adminNote: z.string().trim().max(1000).optional(),
  })
  .superRefine((value, ctx) => {
    if (
      (value.status === "ditolak" || value.status === "perlu_perbaikan") &&
      (value.applicantNote?.length ?? 0) < 3
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["applicantNote"],
        message: "Catatan untuk pemohon wajib diisi minimal 3 karakter.",
      });
    }
  });

export function buildCsv(headers: string[], rows: Array<Array<string | number>>): string {
  const escape = (v: string | number) => {
    const raw = String(v);
    // Prevent spreadsheet applications from evaluating user-entered text as a formula.
    const safe = typeof v === "string" && /^[\s\u0000-\u001f]*[=+\-@]/.test(raw) ? `'${raw}` : raw;
    return `"${safe.replaceAll('"', '""')}"`;
  };
  return [headers.map(escape).join(","), ...rows.map((r) => r.map(escape).join(","))].join("\n");
}
