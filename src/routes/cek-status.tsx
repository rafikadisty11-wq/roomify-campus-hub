import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { AlertCircle, Calendar, Clock, DoorOpen, FileSearch, MessageSquare } from "lucide-react";
import { useState, type FormEvent } from "react";
import { PublicShell } from "@/components/PublicShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { checkBookingStatusFn } from "@/lib/roomify.functions";
import {
  formatDateId,
  formatTimeShort,
  STATUS_META,
  type BookingStatus,
} from "@/lib/roomify-rules";

export const Route = createFileRoute("/cek-status")({
  head: () => ({
    meta: [
      { title: "Cek Status Pengajuan — ROOMIFY" },
      {
        name: "description",
        content: "Masukkan nomor pengajuan ROOMIFY Anda untuk memantau status persetujuan peminjaman ruangan.",
      },
      { property: "og:title", content: "Cek Status Pengajuan — ROOMIFY" },
      { property: "og:description", content: "Lacak status peminjaman ruangan kampus menggunakan nomor pengajuan." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: CekStatusPage,
});

interface BookingStatusResult {
  status: BookingStatus;
  room_name: string;
  booking_date: string;
  start_time: string;
  end_time: string;
  activity_name: string;
  applicant_note: string | null;
  created_at: string;
}

function CekStatusPage() {
  const checkStatus = useServerFn(checkBookingStatusFn);
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<BookingStatusResult | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = code.trim();
    if (trimmed.length < 4) {
      setError("Masukkan nomor pengajuan yang valid (contoh: RMF-...).");
      return;
    }
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await checkStatus({ data: { code: trimmed } });
      if (!res.ok) {
        setError(res.error);
      } else {
        setResult(res.booking as BookingStatusResult);
      }
    } catch {
      setError("Gagal memeriksa status. Silakan coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <PublicShell>
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
        <div className="text-center">
          <h1 className="text-3xl font-bold tracking-tight text-foreground">
            Cek Status Pengajuan
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Masukkan nomor pengajuan yang Anda terima setelah mengirim formulir peminjaman.
          </p>
        </div>

        <Card className="mt-8">
          <CardHeader>
            <CardTitle className="text-lg">Nomor Pengajuan</CardTitle>
            <CardDescription>
              Jaga kerahasiaan nomor pengajuan Anda. Halaman ini hanya menampilkan ringkasan jadwal
              dan status tanpa data pribadi.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:flex-row">
              <div className="flex-1">
                <Label htmlFor="ticket-code" className="sr-only">
                  Nomor Pengajuan
                </Label>
                <Input
                  id="ticket-code"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="RMF-XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX"
                  className="font-mono uppercase"
                  autoComplete="off"
                />
              </div>
              <Button type="submit" disabled={loading}>
                <FileSearch className="mr-2 h-4 w-4" />
                {loading ? "Memeriksa..." : "Cek Status"}
              </Button>
            </form>

            {error && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-status-booked-bg p-3.5 text-sm text-status-booked"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
          </CardContent>
        </Card>

        {result && (
          <Card className="mt-6">
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 border-b border-border pb-4">
              <div>
                <CardTitle className="text-lg">{result.activity_name}</CardTitle>
                <CardDescription>Informasi status pengajuan ruangan</CardDescription>
              </div>
              <span
                className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${STATUS_META[result.status].className}`}
              >
                {STATUS_META[result.status].label}
              </span>
            </CardHeader>
            <CardContent className="space-y-4 pt-5 text-sm">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex items-start gap-2.5">
                  <DoorOpen className="mt-0.5 h-4 w-4 text-primary" />
                  <div>
                    <p className="text-xs text-muted-foreground">Ruangan</p>
                    <p className="font-medium text-foreground">{result.room_name}</p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Calendar className="mt-0.5 h-4 w-4 text-primary" />
                  <div>
                    <p className="text-xs text-muted-foreground">Tanggal Peminjaman</p>
                    <p className="font-medium text-foreground">{formatDateId(result.booking_date)}</p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Clock className="mt-0.5 h-4 w-4 text-primary" />
                  <div>
                    <p className="text-xs text-muted-foreground">Jam Peminjaman</p>
                    <p className="font-medium text-foreground">
                      {formatTimeShort(result.start_time)} – {formatTimeShort(result.end_time)} WIB
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-lg border border-border bg-secondary/40 p-4">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <MessageSquare className="h-3.5 w-3.5" />
                  Catatan Pengelola untuk Pemohon
                </div>
                <p className="mt-1.5 text-sm text-foreground">
                  {result.applicant_note?.trim()
                    ? result.applicant_note
                    : "Belum ada catatan tambahan dari pengelola."}
                </p>
              </div>
            </CardContent>
          </Card>
        )}

        <p className="mt-6 text-center text-xs text-muted-foreground">
          Kehilangan nomor pengajuan? Hubungi admin pengelola ruangan dengan membawa identitas
          pemohon untuk verifikasi manual.
        </p>
      </div>
    </PublicShell>
  );
}