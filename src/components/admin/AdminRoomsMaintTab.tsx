import { useServerFn } from "@tanstack/react-start";
import { mapServerError } from "@/lib/roomify-rules";
import { Plus, Trash2, Upload, Wrench } from "lucide-react";
import { useState, type ChangeEvent, type FormEvent } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  adminDeleteMaintenanceFn,
  adminDeleteRoomFn,
  adminSaveMaintenanceFn,
  adminSaveRoomFn,
  adminUploadRoomPhotoFn,
} from "@/lib/roomify.functions";
import { formatTimeShort, ROOM_CATEGORIES } from "@/lib/roomify-rules";

export interface AdminRoomRow {
  id: string;
  name: string;
  category: string;
  location: string;
  capacity: number;
  facilities: string[];
  photo_url: string | null;
  description: string | null;
  open_time: string;
  close_time: string;
  is_active: boolean;
  is_demo: boolean;
}

export function AdminRoomsTab({
  rooms,
  onRefresh,
}: {
  rooms: AdminRoomRow[];
  onRefresh: () => void;
}) {
  const saveRoom = useServerFn(adminSaveRoomFn);
  const deleteRoom = useServerFn(adminDeleteRoomFn);
  const uploadPhoto = useServerFn(adminUploadRoomPhotoFn);

  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [name, setName] = useState("");
  const [category, setCategory] = useState<string>(ROOM_CATEGORIES[0]);
  const [location, setLocation] = useState("");
  const [capacity, setCapacity] = useState("40");
  const [facilitiesText, setFacilitiesText] = useState("Proyektor, AC, Wi-Fi");
  const [photoUrl, setPhotoUrl] = useState("");
  const [description, setDescription] = useState("");
  const [openTime, setOpenTime] = useState("07:00");
  const [closeTime, setCloseTime] = useState("21:00");
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  function openNew() {
    setEditingId(undefined);
    setName("");
    setCategory(ROOM_CATEGORIES[0]);
    setLocation("");
    setCapacity("40");
    setFacilitiesText("Proyektor, AC, Wi-Fi");
    setPhotoUrl("");
    setDescription("");
    setOpenTime("07:00");
    setCloseTime("21:00");
    setIsActive(true);
    setOpen(true);
  }

  function openEdit(r: AdminRoomRow) {
    setEditingId(r.id);
    setName(r.name);
    setCategory(r.category);
    setLocation(r.location);
    setCapacity(String(r.capacity));
    setFacilitiesText(r.facilities.join(", "));
    setPhotoUrl(r.photo_url ?? "");
    setDescription(r.description ?? "");
    setOpenTime(formatTimeShort(r.open_time));
    setCloseTime(formatTimeShort(r.close_time));
    setIsActive(r.is_active);
    setOpen(true);
  }

  async function handlePhotoFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast.error("Format foto harus JPG, PNG, atau WebP.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Ukuran foto maksimal 5 MB.");
      return;
    }
    setUploading(true);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const res = await uploadPhoto({
        data: { fileName: file.name, mimeType: file.type, base64 },
      });
      if (!res.ok) toast.error(res.error);
      else {
        setPhotoUrl(res.photoUrl);
        toast.success("Foto ruangan berhasil diunggah.");
      }
    } catch {
      toast.error("Gagal mengunggah foto.");
    } finally {
      setUploading(false);
    }
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await saveRoom({
        data: {
          id: editingId,
          name,
          category,
          location,
          capacity: Number(capacity),
          facilities: facilitiesText
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          photo_url: photoUrl || null,
          description: description || null,
          open_time: openTime,
          close_time: closeTime,
          is_active: isActive,
          is_demo: false,
        },
      });
      if (!res.ok) toast.error(res.error);
      else {
        toast.success(editingId ? "Data ruangan diperbarui." : "Ruangan baru ditambahkan.");
        setOpen(false);
        onRefresh();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    const res = await deleteRoom({ data: { id } });
    if (!res.ok) toast.error(res.error);
    else {
      toast.success("Ruangan dihapus.");
      onRefresh();
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          Kelola seluruh ruangan kampus. Data berlabel [DEMO] dapat diedit atau diganti dengan data
          asli kampus.
        </p>
        <Button onClick={openNew}>
          <Plus className="mr-1.5 h-4 w-4" />
          Tambah Ruangan
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {rooms.map((r) => (
          <Card key={r.id} className="overflow-hidden">
            {r.photo_url && (
              <img src={r.photo_url} alt={r.name} className="h-36 w-full object-cover" />
            )}
            <CardContent className="space-y-2 p-4 text-sm">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-primary">{r.category}</p>
                  <h3 className="font-semibold text-foreground">{r.name}</h3>
                </div>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                    r.is_active
                      ? "bg-status-available-bg text-status-available"
                      : "bg-status-maintenance-bg text-status-maintenance"
                  }`}
                >
                  {r.is_active ? "Aktif" : "Nonaktif"}
                </span>
              </div>
              <p className="text-xs text-muted-foreground">
                {r.location} · Kapasitas {r.capacity} · {formatTimeShort(r.open_time)}–
                {formatTimeShort(r.close_time)}
              </p>
              <div className="flex gap-2 pt-2">
                <Button size="sm" variant="outline" className="flex-1" onClick={() => openEdit(r)}>
                  Edit
                </Button>
                <Button size="sm" variant="ghost" onClick={() => handleDelete(r.id)}>
                  <Trash2 className="h-4 w-4 text-destructive" />
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingId ? "Edit Ruangan" : "Tambah Ruangan Baru"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Label>Nama Ruangan</Label>
                <Input required value={name} onChange={(e) => setName(e.target.value)} className="mt-1" />
              </div>
              <div>
                <Label>Kategori</Label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  {ROOM_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label>Kapasitas Maksimal</Label>
                <Input
                  type="number"
                  min={1}
                  required
                  value={capacity}
                  onChange={(e) => setCapacity(e.target.value)}
                  className="mt-1"
                />
              </div>
              <div className="sm:col-span-2">
                <Label>Lokasi</Label>
                <Input required value={location} onChange={(e) => setLocation(e.target.value)} className="mt-1" />
              </div>
              <div>
                <Label>Jam Buka</Label>
                <Input type="time" required value={openTime} onChange={(e) => setOpenTime(e.target.value)} className="mt-1" />
              </div>
              <div>
                <Label>Jam Tutup</Label>
                <Input type="time" required value={closeTime} onChange={(e) => setCloseTime(e.target.value)} className="mt-1" />
              </div>
              <div className="sm:col-span-2">
                <Label>Fasilitas (pisahkan dengan koma)</Label>
                <Input value={facilitiesText} onChange={(e) => setFacilitiesText(e.target.value)} className="mt-1" />
              </div>
              <div className="sm:col-span-2">
                <Label>Foto Ruangan</Label>
                <div className="mt-1 flex items-center gap-2">
                  <Input
                    value={photoUrl}
                    onChange={(e) => setPhotoUrl(e.target.value)}
                    placeholder="/images/rooms/classroom.jpg atau unggah foto"
                  />
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-input bg-secondary px-3 py-2 text-xs font-medium">
                    <Upload className="h-3.5 w-3.5" />
                    {uploading ? "Unggah..." : "Unggah"}
                    <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handlePhotoFile} className="hidden" />
                  </label>
                </div>
              </div>
              <div className="sm:col-span-2">
                <Label>Deskripsi Singkat</Label>
                <Textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} className="mt-1" />
              </div>
              <div className="flex items-center gap-2 sm:col-span-2">
                <Switch checked={isActive} onCheckedChange={setIsActive} id="room-active" />
                <Label htmlFor="room-active">Ruangan Aktif (dapat dipinjam)</Label>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Batal
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Menyimpan..." : "Simpan Ruangan"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function AdminMaintenanceTab({
  rooms,
  maintenances,
  onRefresh,
}: {
  rooms: AdminRoomRow[];
  maintenances: Array<{
    id: string;
    room_id: string;
    kind: string;
    start_date: string;
    end_date: string;
    reason: string | null;
    rooms: { name: string } | null;
  }>;
  onRefresh: () => void;
}) {
  const saveMaint = useServerFn(adminSaveMaintenanceFn);
  const deleteMaint = useServerFn(adminDeleteMaintenanceFn);
  const today = new Date().toISOString().slice(0, 10);

  const [roomId, setRoomId] = useState(rooms[0]?.id ?? "");
  const [kind, setKind] = useState<"perbaikan" | "tutup_sementara">("perbaikan");
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await saveMaint({
        data: { room_id: roomId, kind, start_date: startDate, end_date: endDate, reason },
      });
      if (!res.ok) toast.error(mapServerError(res.error));
      else {
        toast.success("Jadwal pemeliharaan berhasil ditambahkan.");
        setReason("");
        onRefresh();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleRemove(id: string) {
    const res = await deleteMaint({ data: { id } });
    if (!res.ok) toast.error(res.error);
    else {
      toast.success("Ruangan diaktifkan kembali dari pemeliharaan.");
      onRefresh();
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Wrench className="h-4 w-4 text-primary" />
            Jadwalkan Pemeliharaan / Penutupan
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleAdd} className="space-y-3">
            <div>
              <Label>Ruangan</Label>
              <select
                value={roomId}
                onChange={(e) => setRoomId(e.target.value)}
                className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                {rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label>Jenis</Label>
              <select
                value={kind}
                onChange={(e) => setKind(e.target.value as "perbaikan" | "tutup_sementara")}
                className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="perbaikan">Sedang Diperbaiki</option>
                <option value="tutup_sementara">Tutup Sementara</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Label>Tanggal Mulai</Label>
                <Input type="date" required value={startDate} onChange={(e) => setStartDate(e.target.value)} className="mt-1" />
              </div>
              <div>
                <Label>Tanggal Selesai</Label>
                <Input type="date" required value={endDate} onChange={(e) => setEndDate(e.target.value)} className="mt-1" />
              </div>
            </div>
            <div>
              <Label>Keterangan</Label>
              <Textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Contoh: Perawatan AC & proyektor" className="mt-1" />
            </div>
            <Button type="submit" className="w-full" disabled={saving || !roomId}>
              {saving ? "Menyimpan..." : "Simpan Jadwal"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card className="lg:col-span-2">
        <CardHeader>
          <CardTitle className="text-base">Daftar Pemeliharaan Aktif &amp; Terjadwal</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {maintenances.length === 0 ? (
            <p className="text-sm text-muted-foreground">Tidak ada jadwal pemeliharaan ruangan.</p>
          ) : (
            maintenances.map((m) => (
              <div
                key={m.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-3.5 text-sm"
              >
                <div>
                  <p className="font-semibold text-foreground">{m.rooms?.name ?? "Ruangan"}</p>
                  <p className="text-xs text-muted-foreground">
                    {m.start_date} s.d. {m.end_date} ·{" "}
                    {m.kind === "perbaikan" ? "Perbaikan" : "Tutup Sementara"}
                  </p>
                  {m.reason && <p className="mt-1 text-xs text-foreground">{m.reason}</p>}
                </div>
                <Button size="sm" variant="outline" onClick={() => handleRemove(m.id)}>
                  Aktifkan Kembali
                </Button>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}