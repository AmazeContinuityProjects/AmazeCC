"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getActiveRegNumber } from "@/lib/social/identity";
import {
  fetchResolvedIntroSong,
  getCachedRegisterNumber,
  hasPlayedIntroSong,
  markIntroSongPlayed,
  type ResolvedIntroSong,
} from "./gate";

/** Events that count as "the user has interacted with the page". */
const GESTURE_EVENTS = ["pointerdown", "keydown", "touchstart", "scroll"] as const;

function getCachedApplicationNumber(): string {
  try {
    if (typeof window === "undefined") return "";
    const raw = window.localStorage.getItem("profile");
    if (!raw) return "";
    const profile = JSON.parse(raw);
    const app = profile?.applicationNumber ?? profile?.appNumber ?? profile?.application_no;
    return typeof app === "string" ? app.trim() : "";
  } catch {
    return "";
  }
}

function seekToOffset(audio: HTMLAudioElement, startSeconds: number): void {
  const offset = Number.isFinite(startSeconds) && startSeconds > 0 ? startSeconds : 0;
  const duration = audio.duration;
  if (offset > 0 && Number.isFinite(duration) && duration > 0 && offset >= duration) {
    audio.currentTime = 0;
    return;
  }
  if (offset > 0) audio.currentTime = offset;
}

export default function IntroSong({ authorizedId }: { authorizedId?: string | null }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const doneRef = useRef(false);
  const [mounted, setMounted] = useState(false);
  const [song, setSong] = useState<ResolvedIntroSong | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => setMounted(true), []);

  const registerNo = getCachedRegisterNumber() || (authorizedId ?? "").trim() || getActiveRegNumber();
  const applicationNumber = getCachedApplicationNumber();

  useEffect(() => {
    if (!mounted) return;
    if (!registerNo && !applicationNumber) return;
    let cancelled = false;
    (async () => {
      const resolved = await fetchResolvedIntroSong(registerNo, applicationNumber);
      if (cancelled || !resolved) return;
      if (hasPlayedIntroSong(resolved.id, registerNo, applicationNumber)) return;
      setSong(resolved);
      setReady(true);
    })().catch(() => {
      // no-op: intro song is best-effort
    });
    return () => {
      cancelled = true;
    };
  }, [mounted, registerNo, applicationNumber]);

  useEffect(() => {
    if (!ready || !song || doneRef.current) return;

    let cancelled = false;

    const play = async () => {
      if (cancelled || doneRef.current) return;
      doneRef.current = true;
      detach();

      const audio = audioRef.current;
      if (!audio) return;
      seekToOffset(audio, song.startSeconds);
      try {
        await audio.play();
        markIntroSongPlayed(song.id, registerNo, applicationNumber);
      } catch {
        // Still blocked, or source failed. Leave flag unset so next visit can retry.
        doneRef.current = false;
      }
    };

    const onGesture = () => void play();
    function detach() {
      for (const ev of GESTURE_EVENTS) {
        window.removeEventListener(ev, onGesture);
      }
    }

    for (const ev of GESTURE_EVENTS) {
      window.addEventListener(ev, onGesture, { passive: true });
    }

    return () => {
      cancelled = true;
      detach();
    };
  }, [ready, song, registerNo, applicationNumber]);

  const handleError = useCallback(() => {
    // Don't mark as played - transient failures shouldn't burn the one play.
    const audio = audioRef.current;
    console.error("[introSong] audio source failed to load", {
      src: song?.src?.slice(0, 100),
      readyState: audio?.readyState,
      networkState: audio?.networkState,
      code: audio?.error?.code ?? null,
    });
  }, [song]);

  if (!mounted || !song) return null;

  return (
    <audio ref={audioRef} src={song.src} preload="auto" onError={handleError} aria-hidden="true" className="hidden" />
  );
}
