import { createFileRoute, Link } from "@tanstack/react-router";
import {
  CalendarCheck,
  ClipboardList,
  FileSearch,
  Search,
  ShieldCheck,
  Ticket,
} from "lucide-react";
import { PublicShell } from "@/components/PublicShell";
import { Button } from "@/components/ui/button";
import { ROOM_CATEGORIES } from "@/lib/roomify-rules";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "ROOMIFY — Sistem Informasi Peminjaman Ruangan Kampus" },
      {
        name: "description",
        content:
          "Cari ketersediaan ruangan kampus, ajukan peminjaman secara online tanpa login, dan pantau status persetujuan dengan mudah.",
      },
      { property: "og:title", content: "ROOMIFY — Peminjaman Ruangan Kampus" },
      {
        property: "og:description",
        content: "Portal peminjaman dan pengelolaan ruangan kampus yang transparan dan bebas bentrok jadwal.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const STEPS = [
  {
    num: "01",
    title: "Cari & Cek Jadwal",
    desc: "Pilih jenis ruangan, cek kapasitas, fasilitas, dan kalender ketersediaan.",
    icon: Search,
  },
  {
    num: "02",
    title: "Isi Formulir Singkat",
    desc: "Tanpa buat akun atau login. Isi identitas sesuai peran Anda dan detail kegiatan.",
    icon: ClipboardList,
  },
  {
    num: "03",
    title: "Simpan Nomor Pengajuan",
    desc: "Sistem menerbitkan nomor pengajuan unik (RMF-...) sebagai bukti dan kunci cek status.",
    icon: Ticket,
  },
  {
    num: "04",
    title: "Pantau Persetujuan",
    desc: "Pengelola memverifikasi pengajuan. Cek status kapan saja menggunakan nomor pengajuan.",
    icon: CalendarCheck,
  },
];

function Index() {
  return (
    <PublicShell>
      <section className="relative isolate overflow-hidden bg-primary text-primary-foreground">
        <img
          src="/images/hero-campus.jpg"
          alt="Gedung kampus modern ROOMIFY"
          className="absolute inset-0 -z-20 h-full w-full object-cover opacity-30"
        />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-primary via-primary/90 to-primary/70" />
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
          <p className="text-xs font-semibold uppercase tracking-widest text-primary-foreground/80">
            Portal Publik Peminjaman Ruangan Kampus
          </p>
          <h1 className="mt-3 max-w-3xl text-4xl font-bold leading-tight tracking-tight sm:text-6xl">
            Pinjam Ruangan Kampus Tanpa Ribet &amp; Tanpa Bentrok
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-primary-foreground/90 sm:text-lg">
            ROOMIFY memudahkan mahasiswa, dosen, tenaga kependidikan, dan organisasi kampus
            mengecek ketersediaan jadwal, mengajukan peminjaman online, dan memantau persetujuan
            pengelola secara transparan — langsung tanpa registrasi.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg" variant="secondary" className="font-semibold">
              <Link to="/ruangan">
                <Search className="mr-2 h-4 w-4" />
                Cari Ruangan
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              className="border border-primary-foreground/40 bg-primary-foreground/10 font-semibold text-primary-foreground hover:bg-primary-foreground/20"
            >
              <Link to="/ajukan">
                <ClipboardList className="mr-2 h-4 w-4" />
                Ajukan Peminjaman
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="ghost"
              className="font-semibold text-primary-foreground hover:bg-primary-foreground/15 hover:text-primary-foreground"
            >
              <Link to="/cek-status">
                <FileSearch className="mr-2 h-4 w-4" />
                Cek Status Pengajuan
              </Link>
            </Button>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="max-w-2xl">
          <h2 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Panduan Singkat Penggunaan
          </h2>
          <p className="mt-2 text-muted-foreground">
            Empat langkah sederhana untuk mengajukan peminjaman ruangan kampus melalui ROOMIFY.
          </p>
        </div>
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step) => {
            const Icon = step.icon;
            return (
              <div
                key={step.num}
                className="rounded-xl border border-border bg-card p-6 transition-shadow hover:shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent text-primary">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="font-mono text-sm font-semibold text-muted-foreground">
                    {step.num}
                  </span>
                </div>
                <h3 className="mt-4 text-base font-semibold text-foreground">{step.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{step.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      <section className="border-t border-border bg-secondary/50">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-foreground">
                Cakupan Ruangan Kampus
              </h2>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Semua jenis ruangan dapat dikelola dan diperbarui langsung oleh pengelola melalui
                dashboard.
              </p>
            </div>
            <Button asChild variant="outline">
              <Link to="/ruangan">Lihat Semua Ruangan</Link>
            </Button>
          </div>
          <div className="mt-6 flex flex-wrap gap-2.5">
            {ROOM_CATEGORIES.map((cat) => (
              <Link
                key={cat}
                to="/ruangan"
                className="rounded-lg border border-border bg-card px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:border-primary hover:text-primary"
              >
                {cat}
              </Link>
            ))}
          </div>
          <div className="mt-8 flex items-start gap-3 rounded-lg border border-border bg-card p-4 text-sm text-muted-foreground">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
            <p>
              <strong className="text-foreground">Privasi &amp; Persetujuan Resmi:</strong> Identitas
              peminjam tidak ditampilkan di kalender publik. Setiap pengajuan wajib diperiksa dan
              disetujui pengelola sebelum menjadi jadwal resmi.
            </p>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
