"use client";

import { plainErrorMessage } from "@/lib/plainError";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, Camera, ImageUp, RotateCw, Smartphone, VideoOff, X, Zap, ZapOff } from "lucide-react";
import Button from "@/components/custom/shared/Button";
import { captureFrame, decodeToRaster } from "@/lib/scanner/rasterIO";
import type { Raster } from "@/lib/scanner/types";

/**
 * Full-screen live camera viewfinder for capturing document pages.
 *
 * Provides:
 * - Proper responsive DOM scaling (stage fills available flex height without overflow)
 * - Whole-frame video display via object-contain (no aspect-ratio cropping or distortion)
 * - Live A4 framing guide centered and properly bounded
 * - Reliable gallery and system camera import with file array retention
 * - Hardware torch toggle and front/rear camera switcher
 */

interface ScannerCameraProps {
  /** The captured frame, ready for the corner editor. */
  onCapture: (raster: Raster) => void;
  /** The decoded raster of an imported image file. */
  onImport: (raster: Raster) => void;
  /** Multiple files imported at once */
  onImportMultiple?: (rasters: Raster[]) => void;
  onCancel: () => void;
  pageNumber?: number;
}

type CameraState = "starting" | "live" | "denied" | "unavailable";

export default function ScannerCamera({
  onCapture,
  onImport,
  onImportMultiple,
  onCancel,
  pageNumber,
}: ScannerCameraProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const systemInputRef = useRef<HTMLInputElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [state, setState] = useState<CameraState>("starting");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [torch, setTorch] = useState(false);
  const [hasTorch, setHasTorch] = useState(false);
  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  /* Acquire and tear down the stream.
     Waits for `mounted`: the view renders through a portal only after the
     first mount, so starting earlier found no <video> and the stream never
     reached it (owner: no camera preview). */
  useEffect(() => {
    if (!mounted) return;
    let cancelled = false;
    let localStream: MediaStream | null = null;
    const video = videoRef.current;

    if (!navigator.mediaDevices?.getUserMedia) {
      setState("unavailable");
      return;
    }

    setState("starting");

    (async () => {
      try {
        const stream = await openCamera(facingMode);
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        localStream = stream;
        streamRef.current = stream;

        // Check torch capability
        const track = stream.getVideoTracks()[0];
        const capabilities = (track as any)?.getCapabilities?.();
        if (capabilities && "torch" in capabilities) {
          setHasTorch(true);
        } else {
          setHasTorch(false);
        }

        if (video) {
          video.srcObject = stream;
          await video.play().catch(() => {
            /* autoplay policy */
          });
        }
        setState("live");
      } catch (err) {
        if (cancelled) return;
        const name = (err as { name?: string }).name;
        setState(name === "NotAllowedError" || name === "SecurityError" ? "denied" : "unavailable");
      }
    })();

    return () => {
      cancelled = true;
      localStream?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      if (video) video.srcObject = null;
    };
  }, [facingMode, mounted]);

  const toggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    try {
      const next = !torch;
      await (track as any).applyConstraints?.({
        advanced: [{ torch: next }],
      });
      setTorch(next);
    } catch (err) {
      console.warn("Torch constraint error", err);
    }
  };

  const switchCamera = () => {
    setFacingMode((prev) => (prev === "environment" ? "user" : "environment"));
  };

  const handleCapture = () => {
    const video = videoRef.current;
    if (!video || state !== "live" || busy) return;
    setBusy(true);
    setError(null);
    try {
      onCapture(captureFrame(video));
    } catch (err) {
      setError(plainErrorMessage(err, "Could not read a frame from the camera."));
      setBusy(false);
    }
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    // Retain selected files in an array BEFORE resetting input value
    const selectedFiles = Array.from(e.target.files || []);
    if (selectedFiles.length === 0 || busy) return;
    setBusy(true);
    setError(null);
    try {
      if (selectedFiles.length > 1 && onImportMultiple) {
        const rasters: Raster[] = [];
        for (const f of selectedFiles) {
          rasters.push(await decodeToRaster(f));
        }
        onImportMultiple(rasters);
      } else {
        onImport(await decodeToRaster(selectedFiles[0]));
      }
    } catch (err) {
      setError(plainErrorMessage(err, "That image could not be read."));
    } finally {
      try {
        e.target.value = "";
      } catch {}
      setBusy(false);
    }
  };

  const handleSystemCapture = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(e.target.files || []);
    if (selectedFiles.length === 0 || busy) return;
    setBusy(true);
    setError(null);
    try {
      onImport(await decodeToRaster(selectedFiles[0]));
    } catch (err) {
      setError(plainErrorMessage(err, "That photo could not be read."));
    } finally {
      try {
        e.target.value = "";
      } catch {}
      setBusy(false);
    }
  };

  const importButton = (
    <Button
      variant="secondary"
      size="sm"
      onClick={() => fileRef.current?.click()}
      disabled={busy}
      icon={<ImageUp className="h-4 w-4" />}
    >
      Choose from photos
    </Button>
  );

  if (!mounted || typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-[100] flex flex-col bg-black text-white select-none overflow-hidden touch-none h-[100dvh] w-screen">
      {/* ── Top Bar (Fixed height shrink-0) ── */}
      <div className="shrink-0 flex items-center justify-between px-4 py-3 z-20">
        <button
          type="button"
          onClick={onCancel}
          aria-label="Close camera"
          className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-2">
          <span className="rounded-[10px] bg-black/60 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-white border border-white/15 min-h-9">
            {pageNumber ? `Scan Page ${pageNumber}` : "Paper Scanner"}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {hasTorch && (
            <button
              type="button"
              onClick={toggleTorch}
              aria-label="Toggle flashlight"
              className={`flex h-10 w-10 cursor-pointer items-center justify-center rounded-full transition-colors ${
                torch ? "bg-ochre text-black shadow-lg" : "bg-white/10 text-white hover:bg-white/20"
              }`}
            >
              {torch ? <Zap className="h-5 w-5" /> : <ZapOff className="h-5 w-5" />}
            </button>
          )}
          <button
            type="button"
            onClick={switchCamera}
            aria-label="Flip camera"
            title="Switch front / rear camera"
            className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <RotateCw className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* ── Viewfinder stage (Takes exact remaining flex space with min-h-0) ── */}
      <div
        className="relative flex-1 min-h-0 w-full flex items-center justify-center overflow-hidden bg-black"
        style={{ containerType: "size" }}
      >
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          aria-label="Camera preview"
          className={`w-full h-full object-contain pointer-events-none transition-opacity duration-300 ${
            state === "live" ? "opacity-100" : "opacity-0"
          }`}
        />

        {state === "starting" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center z-10">
            <Camera className="h-8 w-8 animate-pulse text-text-muted" aria-hidden />
            <p className="text-sm font-bold text-text-muted font-outfit">Opening camera…</p>
          </div>
        )}

        {state === "denied" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center bg-text-muted z-10 max-w-sm mx-auto">
            <AlertTriangle className="h-8 w-8 text-warning-foreground" aria-hidden />
            <p className="text-base font-bold text-white font-outfit">Camera Access Blocked</p>
            <p className="text-xs text-text-muted leading-relaxed mb-2">
              Enable camera permissions in your browser settings, or use the device's system camera or photo gallery.
            </p>
            <div className="flex flex-col w-full gap-2 pt-2">
              <Button
                variant="primary"
                onClick={() => systemInputRef.current?.click()}
                icon={<Smartphone className="h-4 w-4" />}
              >
                Use device camera
              </Button>
              {importButton}
            </div>
          </div>
        )}

        {state === "unavailable" && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center bg-text-muted z-10 max-w-sm mx-auto">
            <VideoOff className="h-8 w-8 text-text-muted" aria-hidden />
            <p className="text-base font-bold text-white font-outfit">No Camera Available</p>
            <p className="text-xs text-text-muted leading-relaxed mb-2">
              We couldn't detect a live camera stream on this device. You can still scan via system camera or photos.
            </p>
            <div className="flex flex-col w-full gap-2 pt-2">
              <Button
                variant="primary"
                onClick={() => systemInputRef.current?.click()}
                icon={<Smartphone className="h-4 w-4" />}
              >
                Use device camera
              </Button>
              {importButton}
            </div>
          </div>
        )}

        {/* Live A4 Framing Guide Overlay */}
        {state === "live" && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4 sm:p-6">
            <div className="relative aspect-[1/1.414] w-full max-w-[min(82vw,400px)] max-h-[min(65vh,520px)] rounded-2xl border-2 border-border-ink">
              {/* Corner L-brackets */}
              <span className="absolute -left-1 -top-1 h-7 w-7 rounded-tl-xl border-l-[3.5px] border-t-[3.5px] border-white shadow-sm" />
              <span className="absolute -right-1 -top-1 h-7 w-7 rounded-tr-xl border-r-[3.5px] border-t-[3.5px] border-white shadow-sm" />
              <span className="absolute -right-1 -bottom-1 h-7 w-7 rounded-br-xl border-r-[3.5px] border-b-[3.5px] border-white shadow-sm" />
              <span className="absolute -left-1 -bottom-1 h-7 w-7 rounded-bl-xl border-l-[3.5px] border-b-[3.5px] border-white shadow-sm" />

              <div className="absolute inset-x-0 bottom-3 text-center">
                <span className="rounded-[10px] bg-black/75 px-3.5 py-1 text-xs font-bold text-white border border-white/20 min-h-9">
                  Align document within frame
                </span>
              </div>
            </div>
          </div>
        )}

        {error && (
          <div className="absolute inset-x-4 top-4 rounded-xl border border-border-ink bg-danger-surface px-3.5 py-2.5 text-xs font-bold text-danger-foreground z-30">
            {error}
          </div>
        )}
      </div>

      {/* ── Bottom Controls (Fixed height shrink-0, always visible) ── */}
      <div className="shrink-0 flex items-center justify-between px-6 pt-2 pb-6 sm:pb-8 z-20">
        {/* System Camera Launcher */}
        <label
          title="Open device native system camera"
          className="flex flex-col items-center justify-center gap-1.5 text-white/80 hover:text-white transition-all cursor-pointer group"
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 group-hover:bg-white/20 border border-white/10 transition-colors shadow-md">
            <Smartphone className="h-5 w-5 text-primary" />
          </div>
          <span className="text-xs font-bold tracking-tight">System Cam</span>
          <input
            ref={systemInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            disabled={busy}
            className="sr-only"
            onChange={handleSystemCapture}
            tabIndex={0}
          />
        </label>

        {/* Capture Shutter Button */}
        <button
          type="button"
          onClick={handleCapture}
          disabled={state !== "live" || busy}
          aria-label="Capture page"
          className="relative flex h-18 w-18 cursor-pointer items-center justify-center rounded-full border-4 border-white bg-transparent transition-transform duration-150 active:scale-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:cursor-not-allowed disabled:opacity-40 shadow-2xl"
        >
          <span className="h-14 w-14 rounded-full bg-white transition-all group-active:scale-95" />
        </button>

        {/* Gallery / Photos Import */}
        <label
          title="Import photo from device gallery"
          className="flex flex-col items-center justify-center gap-1.5 text-white/80 hover:text-white transition-all cursor-pointer group"
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 group-hover:bg-white/20 border border-white/10 transition-colors shadow-md">
            <ImageUp className="h-5 w-5 text-success-foreground" />
          </div>
          <span className="text-xs font-bold tracking-tight">Gallery</span>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            multiple
            disabled={busy}
            className="sr-only"
            onChange={handleFile}
            tabIndex={0}
          />
        </label>
      </div>
    </div>,
    document.body,
  );
}

/**
 * The camera on the requested side, reliably.
 *
 * `facingMode: { ideal }` plus a portrait-shaped resolution let some phones
 * pick the front camera (it "fit" the resolution better), so a scan opened
 * as a selfie (owner). Ask for the side *exactly*, at a landscape size the
 * sensors actually report; fall back to a preference on devices with one
 * camera; and if a browser still hands over the wrong side, find the right
 * one by its label (labels are readable once permission is granted).
 */
async function openCamera(facing: "environment" | "user"): Promise<MediaStream> {
  const size = { width: { ideal: 1920 }, height: { ideal: 1080 } };
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { exact: facing }, ...size },
      audio: false,
    });
  } catch (err) {
    const name = (err as { name?: string }).name;
    if (name === "NotAllowedError" || name === "SecurityError") throw err;
    // OverconstrainedError / NotFoundError: no camera on that side.
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: facing }, ...size },
      audio: false,
    });
  }

  const got = stream.getVideoTracks()[0]?.getSettings?.().facingMode;
  if (facing === "environment" && got === "user") {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const back = devices.find((d) => d.kind === "videoinput" && /back|rear|environment/i.test(d.label));
      if (back) {
        const better = await navigator.mediaDevices.getUserMedia({
          video: { deviceId: { exact: back.deviceId }, ...size },
          audio: false,
        });
        stream.getTracks().forEach((t) => t.stop());
        stream = better;
      }
    } catch {
      /* keep the stream we have */
    }
  }
  return stream;
}
