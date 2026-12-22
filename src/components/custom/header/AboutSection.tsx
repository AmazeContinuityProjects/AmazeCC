"use client";
import { Heart } from "lucide-react";
import { getAssetPath } from "@/lib/utils";
import buildInfo from "@/data/buildInfo.json";

/**
 * Version and build identity for the About page.
 *
 * The app no longer advertises a package.json semver that drifted from the
 * running code anyway (the page once claimed v2.0.4 while the package was on
 * 3.x). The "version number" is now the commit id the running copy was cut
 * from — `#<short sha>` from the generated `buildInfo.json` — which is also
 * what the Live Changelog and every commit chip elsewhere label builds with,
 * so About, the log and history all speak the same identifier.
 *
 * `buildInfo.json` is written by `scripts/generate-build-info.js` before
 * dev/test/typecheck/build, so it is always current at the moment this
 * renders.
 */
const buildDate = new Date(`${buildInfo.date}T00:00:00`);

export function AboutSection() {
  const facts: [string, string][] = [
    ["Version", `#${buildInfo.commitHash}`],
    ["Updated", buildDate.toLocaleDateString("en-GB", { month: "short", year: "numeric" })],
    ["Platform", "Web app"],
  ];

  return (
    <section className="relative overflow-hidden rounded-2xl border border-zinc-200/80 bg-white p-6 pb-28 sm:p-8 sm:pb-36 dark:border-zinc-800/80 dark:bg-zinc-900/80">
      {/* Our own wordmarks, light and dark, instead of the redesign's brand lockup. */}
      <div className="flex items-center">
        <img src={getAssetPath("/images/icons/wordmarkLight.svg")} alt="AmazeCC" className="h-9 w-auto dark:hidden" />
        <img
          src={getAssetPath("/images/icons/wordmarkDark.svg")}
          alt="AmazeCC"
          className="hidden h-9 w-auto dark:block"
        />
      </div>
      <p className="mt-2 text-sm font-medium text-zinc-500 dark:text-zinc-400">Your campus companion</p>

      <p className="mt-4 max-w-md text-base leading-relaxed text-zinc-600 dark:text-zinc-300">
        Attendance, marks, timetable and campus tools for VIT Chennai, in one place. Free, open source, made by
        students.
      </p>

      <dl className="mt-5 flex flex-wrap gap-2">
        {facts.map(([k, v]) => (
          <div
            key={k}
            className="rounded-lg border border-zinc-200/70 bg-zinc-50 px-2.5 py-1 font-mono text-xs uppercase dark:border-zinc-800 dark:bg-zinc-950/50"
          >
            <dt className="inline text-zinc-500 dark:text-zinc-400">{k} </dt>
            <dd className="inline font-bold text-zinc-800 dark:text-zinc-100">{v}</dd>
          </div>
        ))}
      </dl>

      <p className="mt-5 flex items-center gap-1.5 text-xs font-semibold text-zinc-500 dark:text-zinc-400">
        Made with <Heart className="h-3.5 w-3.5 fill-rose-500 text-rose-500" aria-label="love" /> by students at VIT
        Chennai
      </p>

      {/* The sign-in screen's campus drawing, as this card's horizon. */}
      <div aria-hidden className="about-campus pointer-events-none absolute inset-x-0 bottom-0 h-28 sm:h-36">
        <img
          src={getAssetPath("/landing/campus-day.webp")}
          alt=""
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover object-bottom opacity-50 dark:hidden"
        />
        <img
          src={getAssetPath("/landing/campus-night.webp")}
          alt=""
          loading="lazy"
          decoding="async"
          className="hidden h-full w-full object-cover object-bottom opacity-50 dark:block"
        />
      </div>
    </section>
  );
}
