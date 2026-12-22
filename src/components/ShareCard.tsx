"use client";

import { useState } from "react";

// One tap → an Instagram-ready image (1080×1350): before and after side by side,
// the style and the AI grade, then the phone's share sheet (Instagram, Messages, Save image…).
// Drawn on the phone with a canvas; nothing extra is uploaded.

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous"; // photo links come from Supabase Storage; needed to export the canvas
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

// Draw an image to fill a box (like object-fit: cover), with rounded corners.
function cover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, w: number, h: number, r: number) {
  const s = Math.max(w / img.width, h / img.height);
  const sw = w / s, sh = h / s;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.clip();
  ctx.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h);
  ctx.restore();
}

export default function ShareCard({ before, after, score, title }: {
  before: string | null; after: string; score: number; title: string;
}) {
  const [busy, setBusy] = useState(false);
  const [showGrade, setShowGrade] = useState(true);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function make() {
    setBusy(true); setError(null);
    try {
      const W = 1080, H = 1350;
      const c = document.createElement("canvas");
      c.width = W; c.height = H;
      const ctx = c.getContext("2d")!;

      // Background: deep charcoal with a warm glow.
      const bg = ctx.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, "#0b0b0f"); bg.addColorStop(1, "#16120a");
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      const glow = ctx.createRadialGradient(W * 0.8, H * 0.1, 0, W * 0.8, H * 0.1, 700);
      glow.addColorStop(0, "rgba(251,191,36,0.28)"); glow.addColorStop(1, "rgba(251,191,36,0)");
      ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);

      const [a, b] = await Promise.all([loadImage(after), before ? loadImage(before) : Promise.resolve(null)]);
      const top = 150, ph = 900;
      if (b) {
        const pw = (W - 60 * 2 - 24) / 2;
        cover(ctx, b, 60, top, pw, ph, 36);
        cover(ctx, a, 60 + pw + 24, top, pw, ph, 36);
        ctx.font = "600 34px system-ui, -apple-system, sans-serif";
        for (const [label, x] of [["BEFORE", 60], ["AFTER", 60 + pw + 24]] as const) {
          ctx.fillStyle = "rgba(0,0,0,0.55)";
          ctx.beginPath(); ctx.roundRect(x + 24, top + 24, 190, 60, 30); ctx.fill();
          ctx.fillStyle = "#fff"; ctx.fillText(label, x + 48, top + 66);
        }
      } else {
        cover(ctx, a, 60, top, W - 120, ph, 36);
      }

      // Header
      ctx.fillStyle = "#fbbf24";
      ctx.font = "700 40px system-ui, -apple-system, sans-serif";
      ctx.fillText("✂ AI Haircut Coach", 60, 95);

      // Footer: style + grade
      ctx.fillStyle = "#fff";
      ctx.font = "700 58px system-ui, -apple-system, sans-serif";
      const t = title.length > 30 ? title.slice(0, 29) + "…" : title;
      ctx.fillText(t.charAt(0).toUpperCase() + t.slice(1), 60, top + ph + 110);
      ctx.fillStyle = "rgba(255,255,255,0.6)";
      ctx.font = "400 34px system-ui, -apple-system, sans-serif";
      ctx.fillText("Checked by AI · ai-haircut-coach.vercel.app", 60, top + ph + 165);
      if (showGrade) {
        const cx = W - 150, cy = top + ph + 110;
        ctx.fillStyle = score >= 90 ? "#22c55e" : "#fbbf24";
        ctx.beginPath(); ctx.arc(cx, cy, 90, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#000"; ctx.textAlign = "center";
        ctx.font = "800 76px system-ui, -apple-system, sans-serif";
        ctx.fillText(String(score), cx, cy + 26);
        ctx.font = "600 24px system-ui, -apple-system, sans-serif";
        ctx.fillText("AI GRADE", cx, cy + 62);
        ctx.textAlign = "left";
      }

      const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", 0.92));
      if (!blob) throw new Error("Couldn't make the image.");
      const file = new File([blob], "haircut.jpg", { type: "image/jpeg" });
      setPreview(URL.createObjectURL(blob));

      // Phone share sheet (Instagram, Messages, Save Image…); otherwise the preview below can be saved.
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: "My haircut" }).catch(() => {});
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't make the card.");
    }
    setBusy(false);
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <button onClick={make} disabled={busy}
          className="flex-1 rounded-xl bg-gradient-to-r from-pink-500 via-fuchsia-500 to-amber-400 px-4 py-3 font-semibold text-white disabled:opacity-50">
          {busy ? "Making your card…" : before ? "Share before / after" : "Share this cut"}
        </button>
        <label className="flex items-center gap-1.5 text-xs text-neutral-400">
          <input type="checkbox" checked={showGrade} onChange={(e) => setShowGrade(e.target.checked)} className="accent-amber-400" />
          grade
        </label>
      </div>
      {error && <p className="text-xs text-red-300">{error}</p>}
      {preview && (
        <div className="space-y-1">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview} alt="Share card" className="w-full rounded-xl" />
          <p className="text-center text-xs text-neutral-500">Press and hold the image to save it, or post it from the share sheet.</p>
        </div>
      )}
    </div>
  );
}
