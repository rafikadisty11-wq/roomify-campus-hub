import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/room-photo")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const path = url.searchParams.get("path") ?? "";
        if (!/^[a-zA-Z0-9._-]{4,120}$/.test(path) || path.includes("..")) {
          return new Response("Not found", { status: 404 });
        }
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const publicPhotoUrl = `/api/public/room-photo?path=${encodeURIComponent(path)}`;
        const { data: publishedRooms, error: roomError } = await supabaseAdmin
          .from("rooms")
          .select("id")
          .eq("is_active", true)
          .eq("photo_url", publicPhotoUrl)
          .limit(1);
        if (roomError || !publishedRooms?.length) {
          return new Response("Not found", { status: 404 });
        }
        const { data, error } = await supabaseAdmin.storage.from("room-photos").download(path);
        if (error || !data) {
          return new Response("Not found", { status: 404 });
        }
        const contentType = data.type || "image/jpeg";
        return new Response(await data.arrayBuffer(), {
          status: 200,
          headers: {
            "Content-Type": contentType,
            "Cache-Control": "public, max-age=3600",
          },
        });
      },
    },
  },
});