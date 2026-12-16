import { describe, expect, it } from "vitest";
import {
  adminStatusInputSchema,
  bookingFormSchema,
  buildCsv,
  getRoomAvailability,
  mapServerError,
  validateBookingRules,
  type BookingRuleInput,
} from "@/lib/roomify-rules";

const baseRule: BookingRuleInput = {
  bookingDate: "2026-12-10",
  todayDate: "2026-12-03",
  startTime: "09:00",
  endTime: "11:00",
  participants: 30,
  roomCapacity: 40,
  roomOpenTime: "07:00",
  roomCloseTime: "21:00",
  roomActive: true,
  maxDurationMinutes: 480,
  holidays: ["2026-12-25"],
  maintenanceRanges: [{ start_date: "2026-12-15", end_date: "2026-12-16" }],
  approvedSlots: [{ start_time: "13:00", end_time: "15:00" }],
  bufferMinutes: 15,
};

describe("ROOMIFY room availability", () => {
  const availabilityBase = {
    roomId: "room-a",
    roomActive: true,
    date: "2026-12-10",
    todayDate: "2026-12-03",
    startTime: "09:00",
    endTime: "11:00",
    roomOpenTime: "07:00",
    roomCloseTime: "21:00",
    holidays: ["2026-12-25"],
    bufferMinutes: 15,
    maintenances: [],
    schedule: [
      {
        room_id: "room-a",
        start_time: "09:00",
        end_time: "11:00",
        status: "disetujui" as const,
      },
    ],
  };

  it("marks an approved overlapping room as booked", () => {
    expect(getRoomAvailability(availabilityBase)).toBe("booked");
  });

  it("keeps an approved room unavailable during the 15 minute buffer", () => {
    expect(getRoomAvailability({ ...availabilityBase, startTime: "11:10", endTime: "12:00" })).toBe(
      "booked",
    );
  });

  it("makes the room available after the buffer ends", () => {
    expect(getRoomAvailability({ ...availabilityBase, startTime: "11:15", endTime: "12:00" })).toBe(
      "available",
    );
  });

  it("does not mark a different room as booked", () => {
    expect(getRoomAvailability({ ...availabilityBase, roomId: "room-b" })).toBe("available");
  });

  it("marks an overlapping unapproved request as pending instead of booked", () => {
    expect(
      getRoomAvailability({
        ...availabilityBase,
        schedule: [{ ...availabilityBase.schedule[0]!, status: "menunggu" }],
      }),
    ).toBe("pending");
  });

  it("rejects times outside room operating hours", () => {
    expect(getRoomAvailability({ ...availabilityBase, startTime: "06:30" })).toBe("unavailable");
  });

  it("rejects campus holidays", () => {
    expect(getRoomAvailability({ ...availabilityBase, date: "2026-12-25" })).toBe("unavailable");
  });

  it("rejects past dates", () => {
    expect(getRoomAvailability({ ...availabilityBase, date: "2026-12-01" })).toBe("unavailable");
  });

  it("rejects an invalid time range", () => {
    expect(getRoomAvailability({ ...availabilityBase, endTime: "09:00" })).toBe("unavailable");
  });
});

describe("ROOMIFY maintenance errors", () => {
  it("shows the approved-booking conflict instead of the generic maintenance message", () => {
    expect(mapServerError("MAINTENANCE_CONFLICT")).toContain("Batalkan atau ubah jadwal");
  });
});

describe("ROOMIFY admin decision notes", () => {
  const base = { bookingId: "11111111-1111-4111-8111-111111111111" };

  it("requires a rejection reason", () => {
    expect(adminStatusInputSchema.safeParse({ ...base, status: "ditolak" }).success).toBe(false);
    expect(
      adminStatusInputSchema.safeParse({
        ...base,
        status: "ditolak",
        applicantNote: "Jadwal bertabrakan dengan kegiatan lain.",
      }).success,
    ).toBe(true);
  });

  it("requires clear instructions when requesting corrections", () => {
    expect(adminStatusInputSchema.safeParse({ ...base, status: "perlu_perbaikan" }).success).toBe(
      false,
    );
    expect(
      adminStatusInputSchema.safeParse({
        ...base,
        status: "perlu_perbaikan",
        applicantNote: "Perbaiki jumlah peserta sesuai kapasitas ruangan.",
      }).success,
    ).toBe(true);
  });

  it("allows approval without an additional note", () => {
    expect(adminStatusInputSchema.safeParse({ ...base, status: "disetujui" }).success).toBe(true);
  });
});

describe("ROOMIFY booking rules", () => {
  it("accepts a valid booking request", () => {
    expect(validateBookingRules(baseRule)).toBeNull();
  });

  it("rejects past dates", () => {
    expect(validateBookingRules({ ...baseRule, bookingDate: "2026-12-01" })).toBe("DATE_PAST");
  });

  it("rejects end time earlier than or equal to start time", () => {
    expect(validateBookingRules({ ...baseRule, startTime: "11:00", endTime: "10:00" })).toBe(
      "TIME_ORDER",
    );
  });

  it("rejects booking outside room operating hours", () => {
    expect(validateBookingRules({ ...baseRule, startTime: "06:30", endTime: "08:00" })).toBe(
      "OUTSIDE_HOURS",
    );
  });

  it("rejects participants exceeding room capacity", () => {
    expect(validateBookingRules({ ...baseRule, participants: 41 })).toBe("OVER_CAPACITY");
  });

  it("rejects booking during maintenance window", () => {
    expect(validateBookingRules({ ...baseRule, bookingDate: "2026-12-15" })).toBe("MAINTENANCE");
  });

  it("rejects booking overlapping approved slot including buffer", () => {
    expect(validateBookingRules({ ...baseRule, startTime: "12:00", endTime: "12:50" })).toBe(
      "SLOT_TAKEN",
    );
  });

  it("rejects booking on campus holiday", () => {
    expect(validateBookingRules({ ...baseRule, bookingDate: "2026-12-25" })).toBe("HOLIDAY");
  });

  it("requires NIM and academic fields for mahasiswa but not for dosen", () => {
    const common = {
      full_name: "Budi Santoso",
      activity_name: "Rapat Proyek",
      purpose: "Koordinasi tugas mata kuliah",
      room_id: "11111111-1111-4111-8111-111111111111",
      participants: 15,
      booking_date: "2026-12-10",
      start_time: "09:00",
      end_time: "11:00",
    };
    expect(bookingFormSchema.safeParse({ ...common, requester_type: "mahasiswa" }).success).toBe(
      false,
    );
    expect(
      bookingFormSchema.safeParse({
        ...common,
        requester_type: "dosen",
        faculty: "Fakultas Ekonomi",
      }).success,
    ).toBe(true);
  });

  it("builds valid escaped CSV output", () => {
    const csv = buildCsv(["Ruangan", "Status"], [['Aula "Utama"', "disetujui"]]);
    expect(csv).toBe('"Ruangan","Status"\n"Aula ""Utama""","disetujui"');
  });

  it.each(["=1+1", "+1+1", "-1+1", "@SUM(A1)", "  =1+1"])(
    "neutralizes spreadsheet formula text: %s",
    (value) => {
      const csv = buildCsv(["Kegiatan"], [[value]]);
      expect(csv).toContain(`"'${value}"`);
    },
  );
});
