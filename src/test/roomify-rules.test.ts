import { describe, expect, it } from "vitest";
import {
  bookingFormSchema,
  buildCsv,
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

describe("ROOMIFY booking rules", () => {
  it("accepts a valid booking request", () => {
    expect(validateBookingRules(baseRule)).toBeNull();
  });

  it("rejects past dates", () => {
    expect(validateBookingRules({ ...baseRule, bookingDate: "2026-12-01" })).toBe("DATE_PAST");
  });

  it("rejects end time earlier than or equal to start time", () => {
    expect(validateBookingRules({ ...baseRule, startTime: "11:00", endTime: "10:00" })).toBe("TIME_ORDER");
  });

  it("rejects booking outside room operating hours", () => {
    expect(validateBookingRules({ ...baseRule, startTime: "06:30", endTime: "08:00" })).toBe("OUTSIDE_HOURS");
  });

  it("rejects participants exceeding room capacity", () => {
    expect(validateBookingRules({ ...baseRule, participants: 41 })).toBe("OVER_CAPACITY");
  });

  it("rejects booking during maintenance window", () => {
    expect(validateBookingRules({ ...baseRule, bookingDate: "2026-12-15" })).toBe("MAINTENANCE");
  });

  it("rejects booking overlapping approved slot including buffer", () => {
    expect(validateBookingRules({ ...baseRule, startTime: "12:00", endTime: "12:50" })).toBe("SLOT_TAKEN");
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
    expect(bookingFormSchema.safeParse({ ...common, requester_type: "mahasiswa" }).success).toBe(false);
    expect(
      bookingFormSchema.safeParse({ ...common, requester_type: "dosen", faculty: "Fakultas Ekonomi" }).success,
    ).toBe(true);
  });

  it("builds valid escaped CSV output", () => {
    const csv = buildCsv(["Ruangan", "Status"], [['Aula "Utama"', "disetujui"]]);
    expect(csv).toBe('"Ruangan","Status"\n"Aula ""Utama""","disetujui"');
  });
});