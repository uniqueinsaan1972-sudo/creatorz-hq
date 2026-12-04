import { useEffect, useState } from "react";
import { useObjectUrl } from "@/hooks/use-local-state";

export interface VideoInfo { duration: number; width: number; height: number }

// Reads duration/resolution and grabs one frame to use as a thumbnail preview. Runs entirely in the browser.
export function useVideoMeta(file: File | null) {
  const url = useObjectUrl(file);
  const [info, setInfo] = useState<VideoInfo | null>(null);
  const [frame, setFrame] = useState<{ url: string; blob: Blob } | null>(null);

  useEffect(() => {
    setInfo(null); setFrame(null);
    if (!url) return;
    let live = true;
    const v = document.createElement("video");
    v.preload = "metadata"; v.muted = true; v.playsInline = true; v.src = url;
    v.onloadedmetadata = () => {
      if (!live) return;
      setInfo({ duration: v.duration, width: v.videoWidth, height: v.videoHeight });
      v.currentTime = Math.min(1, (v.duration || 2) / 2);
    };
    v.onseeked = () => {
      if (!live || !v.videoWidth) return;
      try {
        const c = document.createElement("canvas");
        c.width = Math.min(v.videoWidth, 1280);
        c.height = Math.round((c.width * v.videoHeight) / v.videoWidth);
        c.getContext("2d")!.drawImage(v, 0, 0, c.width, c.height);
        c.toBlob((b) => { if (b && live) setFrame({ url: URL.createObjectURL(b), blob: b }); }, "image/jpeg", 0.85);
      } catch { /* some codecs can't be drawn; the preview is optional */ }
    };
    return () => { live = false; v.removeAttribute("src"); v.load(); };
  }, [url]);

  useEffect(() => () => { if (frame) URL.revokeObjectURL(frame.url); }, [frame]);
  return { url, info, frame };
}
