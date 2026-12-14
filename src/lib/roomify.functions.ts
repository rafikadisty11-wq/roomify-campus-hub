import { createClient } from "@supabase/supabase-js";
import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";
import { adminStatusInputSchema, bookingFormSchema, mapServerError } from "./roomify-rules";

function createPublicSupabase() {
  const url = process.env["SUPABASE_URL"]!;
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) {
          h.delete("Authorization");
        }
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}

function getClientIp(): string {
  // Cloudflare overwrites this header; do not trust caller-controlled forwarding headers.
  return getRequestHeader("cf-connecting-ip")?.trim() || "unknown";
}

async function getTicketRateKey(code: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(code.trim().toUpperCase()),
  );
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export const getPublicCatalogFn = createServerFn({ method: "GET" }).handler(async () => {
  const sb = createPublicSupabase();
  const [roomsRes, maintRes, settingsRes] = await Promise.all([
    sb
      .from("rooms")
      .select("id, name, category, location, capacity, facilities, photo_url, description, open_time, close_time, is_active")
      .order("name", { ascending: true })
      .limit(200),
    sb
      .from("maintenances")
      .select("id, room_id, kind, start_date, end_date, reason")
      .order("start_date", { ascending: true })
      .limit(200),
    sb.from("settings").select("*").eq("id", 1).maybeSingle(),
  ]);
  if (roomsRes.error) throw new Error(roomsRes.error.message);
  if (maintRes.error) throw new Error(maintRes.error.message);
  if (settingsRes.error) throw new Error(settingsRes.error.message);
  return {
    rooms: roomsRes.data ?? [],
    maintenances: maintRes.data ?? [],
    settings: settingsRes.data ?? null,
  };
});

export const getPublicScheduleFn = createServerFn({ method: "GET" })
  .inputValidator((input: { from: string; to: string }) =>
    z
      .object({
        from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const sb = createPublicSupabase();
    const { data: rows, error } = await sb.rpc("public_schedule", {
      _from: data.from,
      _to: data.to,
    });
    if (error) throw new Error(error.message);
    return rows ?? [];
  });

export const submitBookingFn = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => bookingFormSchema.parse(input))
  .handler(async ({ data }) => {
    if (data.website && data.website.length > 0) {
      return { ok: false as const, error: "Permintaan tidak valid." };
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const ip = getClientIp();
    const { data: allowed } = await supabaseAdmin.rpc("hit_rate_limit", {
      _key: `submit:${ip}`,
      _window_seconds: 600,
      _max: 12,
    });
    if (allowed === false) {
      return { ok: false as const, error: mapServerError("RATE_LIMITED") };
    }

    const { data: ticketCode, error } = await supabaseAdmin.rpc("submit_booking", {
      p: {
        requester_type: data.requester_type,
        full_name: data.full_name,
        nim: data.nim ?? "",
        faculty: data.faculty ?? "",
        study_program: data.study_program ?? "",
        cohort: data.cohort ?? "",
        work_unit: data.work_unit ?? "",
        organization_name: data.organization_name ?? "",
        activity_name: data.activity_name,
        purpose: data.purpose,
        room_id: data.room_id,
        participants: data.participants,
        booking_date: data.booking_date,
        start_time: data.start_time,
        end_time: data.end_time,
      },
    });

    if (error || !ticketCode) {
      return { ok: false as const, error: mapServerError(error?.message ?? "") };
    }
    return { ok: true as const, ticketCode };
  });

export const checkBookingStatusFn = createServerFn({ method: "POST" })
  .inputValidator((input: { code: string }) =>
    z.object({ code: z.string().trim().min(4).max(80) }).parse(input),
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const ip = getClientIp();
    const ticketRateKey = await getTicketRateKey(data.code);
    const [ipLimit, ticketLimit] = await Promise.all([
      supabaseAdmin.rpc("hit_rate_limit", {
        _key: `check-ip:${ip}`,
        _window_seconds: 300,
        _max: 30,
      }),
      supabaseAdmin.rpc("hit_rate_limit", {
        _key: `check-ticket:${ticketRateKey}`,
        _window_seconds: 300,
        _max: 10,
      }),
    ]);
    if (ipLimit.error || ticketLimit.error) {
      return { ok: false as const, error: "Pemeriksaan status sedang tidak tersedia. Coba lagi sebentar lagi." };
    }
    if (ipLimit.data === false || ticketLimit.data === false) {
      return { ok: false as const, error: mapServerError("RATE_LIMITED") };
    }
    const { data: rows, error } = await supabaseAdmin.rpc("check_booking", {
      _code: data.code,
    });
    if (error || !rows || rows.length === 0) {
      return {
        ok: false as const,
        error: "Nomor pengajuan tidak ditemukan. Periksa kembali nomor Anda atau hubungi pengelola.",
      };
    }
    const row = rows[0]!;
    return { ok: true as const, booking: row };
  });

async function assertAdmin(
  supabase: Parameters<Parameters<typeof createServerFn>[0] extends never ? never : never> extends never
    ? any
    : any,
  userId: string,
) {
  const { data: isAdmin, error } = await supabase.rpc("has_role", {
    _user_id: userId,
    _role: "admin",
  });
  if (error || !isAdmin) {
    throw new Error("FORBIDDEN");
  }
}

export const checkAdminRoleFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    return { isAdmin: Boolean(isAdmin), userId: context.userId };
  });

export const getAdminDataFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const [roomsRes, bookingsRes, maintRes, settingsRes, logsRes] = await Promise.all([
      context.supabase.from("rooms").select("*").order("name", { ascending: true }).limit(200),
      context.supabase
        .from("bookings")
        .select("*, rooms(name, category, location, capacity)")
        .order("created_at", { ascending: false })
        .limit(500),
      context.supabase
        .from("maintenances")
        .select("*, rooms(name)")
        .order("start_date", { ascending: false })
        .limit(200),
      context.supabase.from("settings").select("*").eq("id", 1).maybeSingle(),
      context.supabase
        .from("audit_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100),
    ]);
    return {
      rooms: roomsRes.data ?? [],
      bookings: bookingsRes.data ?? [],
      maintenances: maintRes.data ?? [],
      settings: settingsRes.data ?? null,
      auditLogs: logsRes.data ?? [],
    };
  });

export const getBookingHistoryFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { bookingId: string }) =>
    z.object({ bookingId: z.string().uuid() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { data: rows, error } = await context.supabase
      .from("booking_history")
      .select("*")
      .eq("booking_id", data.bookingId)
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) throw new Error(error.message);
    return rows ?? [];
  });

export const adminSetBookingStatusFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => adminStatusInputSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { error } = await context.supabase.rpc("admin_set_status", {
      _booking_id: data.bookingId,
      _status: data.status,
      _applicant_note: data.applicantNote ?? "",
      _admin_note: data.adminNote ?? "",
    });
    if (error) {
      return { ok: false as const, error: mapServerError(error.message) };
    }
    return { ok: true as const };
  });

const roomPayloadSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(2).max(120),
  category: z.string().trim().min(2).max(60),
  location: z.string().trim().min(2).max(120),
  capacity: z.coerce.number().int().min(1).max(10000),
  facilities: z.array(z.string().trim().min(1)).max(30),
  photo_url: z.string().trim().max(500).nullable().optional(),
  description: z.string().trim().max(500).nullable().optional(),
  open_time: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
  close_time: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
  is_active: z.boolean(),
  is_demo: z.boolean().optional(),
});

export const adminSaveRoomFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => roomPayloadSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const payload = {
      name: data.name,
      category: data.category,
      location: data.location,
      capacity: data.capacity,
      facilities: data.facilities,
      photo_url: data.photo_url ?? null,
      description: data.description ?? null,
      open_time: data.open_time,
      close_time: data.close_time,
      is_active: data.is_active,
      is_demo: data.is_demo ?? false,
      updated_at: new Date().toISOString(),
    };
    if (data.id) {
      const { error } = await context.supabase.from("rooms").update(payload).eq("id", data.id);
      if (error) return { ok: false as const, error: error.message };
    } else {
      const { error } = await context.supabase.from("rooms").insert(payload);
      if (error) return { ok: false as const, error: error.message };
    }
    return { ok: true as const };
  });

export const adminDeleteRoomFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { error } = await context.supabase.from("rooms").delete().eq("id", data.id);
    if (error) {
      return {
        ok: false as const,
        error: "Ruangan yang sudah memiliki riwayat pengajuan sebaiknya dinonaktifkan saja.",
      };
    }
    return { ok: true as const };
  });

export const adminSaveMaintenanceFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        room_id: z.string().uuid(),
        kind: z.enum(["perbaikan", "tutup_sementara"]),
        start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        reason: z.string().trim().max(300).optional(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    if (data.end_date < data.start_date) {
      return { ok: false as const, error: "Tanggal selesai harus sama atau setelah tanggal mulai." };
    }
    const { error } = await context.supabase.rpc("admin_add_maintenance", {
      _room_id: data.room_id,
      _kind: data.kind,
      _start_date: data.start_date,
      _end_date: data.end_date,
      _reason: data.reason ?? "",
    });
    if (error) return { ok: false as const, error: mapServerError(error.message) };
    return { ok: true as const };
  });

export const adminDeleteMaintenanceFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string }) => z.object({ id: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { error } = await context.supabase.from("maintenances").delete().eq("id", data.id);
    if (error) return { ok: false as const, error: error.message };
    return { ok: true as const };
  });

export const adminUpdateSettingsFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        default_open_time: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
        default_close_time: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/),
        max_duration_minutes: z.coerce.number().int().min(30).max(1440),
        buffer_minutes: z.coerce.number().int().min(0).max(180),
        min_lead_hours: z.coerce.number().int().min(0).max(720),
        holidays: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).max(100),
        cancellation_policy: z.string().trim().min(5).max(1000),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { error } = await context.supabase
      .from("settings")
      .update({ ...data, updated_at: new Date().toISOString() })
      .eq("id", 1);
    if (error) return { ok: false as const, error: error.message };
    return { ok: true as const };
  });

export const adminLogAuthEventFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { action: "login" | "logout" }) =>
    z.object({ action: z.enum(["login", "logout"]) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    await context.supabase.from("audit_logs").insert({
      actor_id: context.userId,
      action: data.action,
      entity: "auth",
      details: {},
    });
    return { ok: true as const };
  });

export const adminUploadRoomPhotoFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { fileName: string; mimeType: string; base64: string }) =>
    z
      .object({
        fileName: z.string().min(1).max(120),
        mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
        base64: z.string().min(10).max(7_000_000),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const ext = data.mimeType === "image/png" ? "png" : data.mimeType === "image/webp" ? "webp" : "jpg";
    const safeName = `room-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const bytes = Uint8Array.from(atob(data.base64), (c) => c.charCodeAt(0));
    if (bytes.byteLength > 5 * 1024 * 1024) {
      return { ok: false as const, error: "Ukuran foto maksimal 5 MB." };
    }
    const { error } = await context.supabase.storage
      .from("room-photos")
      .upload(safeName, bytes, { contentType: data.mimeType, upsert: false });
    if (error) return { ok: false as const, error: error.message };
    return { ok: true as const, photoUrl: `/api/public/room-photo?path=${encodeURIComponent(safeName)}` };
  });