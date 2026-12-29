"use client";

import { useState, useEffect } from "react";
import { ArrowLeft, ShieldCheck, FileText } from "lucide-react";
import Link from "next/link";
import ThemeToggle from "@/components/custom/ThemeToggle";
import { umamiConfigured } from "@/lib/umami";

export default function PrivacyPolicyPage() {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <div className="flex flex-col items-center justify-center min-h-screen w-full px-4 py-24 bg-slate-50/60 dark:bg-background transition-colors duration-300 relative overflow-hidden text-slate-800 dark:text-gray-200 font-sans">
      {/* Sticky Header Navigation */}
      <nav
        className="fixed top-0 left-0 right-0 z-50 bg-white/80 dark:bg-background/80 backdrop-blur-xl border-b border-slate-200/80 dark:border-white/[0.08] transition-all"
        style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}
      >
        <div className="mx-auto max-w-3xl px-4 py-2 sm:flex sm:h-16 sm:items-center sm:justify-between sm:gap-4 sm:px-6 sm:py-0">
          {/* Mobile: back + theme share the first row; tabs get their own row. */}
          <div className="flex items-center justify-between gap-2 sm:shrink-0">
            <Link
              href="/"
              className="inline-flex min-h-11 items-center gap-2 whitespace-nowrap text-xs font-bold text-slate-600 dark:text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors py-1.5 px-3 rounded-xl bg-slate-100 dark:bg-neutral-900/60 border border-slate-200/60 dark:border-white/[0.06] focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              <ArrowLeft size={14} />
              <span>Back to AmazeCC</span>
            </Link>
            <div className="flex shrink-0 items-center gap-3">{mounted && <ThemeToggle />}</div>
          </div>

          {/* Switcher Tab between Privacy, Terms & Friend Finder — full width on phones, no hidden scroll strip */}
          <div className="mt-2 grid w-full grid-cols-3 gap-1 rounded-2xl border border-slate-200/60 bg-slate-200/60 p-1 dark:border-white/[0.06] dark:bg-neutral-900/80 sm:mt-0 sm:w-auto sm:shrink-0 sm:flex sm:items-center">
            <Link
              href="/privacy"
              aria-current="page"
              className="flex min-h-11 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-2 py-1 text-xs font-extrabold bg-white dark:bg-neutral-800 text-indigo-600 dark:text-white shadow-xs transition-all focus-visible:ring-2 focus-visible:ring-indigo-500 sm:px-3"
            >
              <ShieldCheck size={13} />
              <span className="hidden sm:inline">Privacy Policy</span>
              <span className="sm:hidden">Privacy</span>
            </Link>
            <Link
              href="/terms"
              className="flex min-h-11 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-2 py-1 text-xs font-semibold text-slate-600 dark:text-gray-400 hover:text-slate-900 dark:hover:text-white transition-all focus-visible:ring-2 focus-visible:ring-indigo-500 sm:px-3"
            >
              <FileText size={13} />
              <span className="hidden sm:inline">Terms of Service</span>
              <span className="sm:hidden">Terms</span>
            </Link>
            <Link
              href="/friend-finder/disclaimer"
              className="flex min-h-11 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-2 py-1 text-xs font-semibold text-slate-600 dark:text-gray-400 hover:text-slate-900 dark:hover:text-white transition-all focus-visible:ring-2 focus-visible:ring-indigo-500 sm:px-3"
            >
              <ShieldCheck size={13} />
              <span className="hidden sm:inline">Friend Finder</span>
              <span className="sm:hidden">Disclaimer</span>
            </Link>
          </div>
        </div>
      </nav>

      <div className="w-full max-w-2xl space-y-6 relative z-10 pt-10">
        {/* Content Card */}
        <div className="card-surface border border-border-strong dark:border-border rounded-[24px] p-8 shadow-xs space-y-6 text-slate-700 dark:text-gray-300">
          <div className="border-b border-slate-100 dark:border-white/[0.08] pb-4">
            <h1 className="text-[32px] font-black tracking-tight text-balance leading-[1.15] text-slate-900 dark:text-white font-[family-name:var(--font-outfit)]">
              Privacy Policy
            </h1>
            <p className="text-xs text-slate-500 dark:text-gray-400 mt-1 font-medium">Last updated: 25 Dec, 2026</p>
          </div>

          <div className="space-y-5 max-w-prose text-sm leading-normal font-medium text-pretty">
            <p>
              This Privacy Policy describes how <strong>AmazeCC</strong> handles data when you use the app.
            </p>

            <section className="space-y-2">
              <h2 className="text-xl font-black tracking-tight text-slate-900 dark:text-white">Your Logins</h2>
              <p>
                Passwords you save, such as VTOP and Moodle, are kept <strong>on your device</strong> and encrypted
                there when your browser supports it. When you sync, your login passes through an AmazeCC server, which
                uses it to sign in for you. We do not save your passwords on our servers.
              </p>
            </section>

            {process.env.NEXT_PUBLIC_PRIVATE_SIGNIN === "1" && (
              <section className="space-y-2">
                <h2 className="text-xl font-black tracking-tight text-slate-900 dark:text-white">Private Sign-in</h2>
                <p>
                  If you turn on <strong>Private sign-in</strong>, your VTOP, Events and Moodle passwords are encrypted
                  in your browser and only VIT can open them. They pass through our server, which can&rsquo;t read them.
                  The same goes for the list of your other college logins on VTOP.
                </p>
                <p>
                  Our server still receives the temporary session VIT gives you after signing in, and uses it to load
                  your attendance, marks and other pages. If Private sign-in can&rsquo;t connect, the app tells you. It
                  never switches to the usual way by itself.
                </p>
              </section>
            )}

            <section className="space-y-2">
              <h2 className="text-xl font-black tracking-tight text-slate-900 dark:text-white">Your Academic Data</h2>
              <p>
                Attendance, marks, grades and your profile are read from VTOP through an AmazeCC server and saved{" "}
                <strong>on your device</strong>. We do not keep a copy, except for the class statistics and optional
                features described below.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-xl font-black tracking-tight text-slate-900 dark:text-white">Class Statistics</h2>
              <p>
                To show class averages, the server uses your marks to update class totals. Our database keeps those
                totals, the list of classes you are in, and a scrambled code for each mark so that it is not counted
                twice. These are filed under a scrambled ID made from your registration number, not your name. The marks
                themselves are not saved.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-xl font-black tracking-tight text-slate-900 dark:text-white">
                UniCC (Only With Your Permission)
              </h2>
              <p>
                <strong>UniCC</strong> is a separate project that we trust but do not run. If our servers do not answer,
                the app asks whether to load your data through it, and remembers if you agree. UniCC then receives your
                VTOP session, which gives access to your VTOP account until the session ends, and your Moodle login if
                you saved one. Your VTOP password is not sent. You can withdraw permission in Profile, under API
                Priority Order.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-xl font-black tracking-tight text-slate-900 dark:text-white">
                Friend Finder (Voluntary Timetable Matching)
              </h2>
              <p>
                The optional <strong>Friend Finder</strong> feature allows students to find classmates sharing their
                registered course sections for the upcoming semester. If and only if you explicitly choose to publish
                your registered timetable, your verified name, university registration number (e.g.{" "}
                <code>25BXX0001</code>), and enrolled section identifiers are shared with classmates enrolled in those
                exact sections.
              </p>
              <p>
                Visibility is strictly reciprocal: only students sharing your sections can view you. You can switch your
                profile to &ldquo;Hidden&rdquo; or permanently delete your timetable registration at any time. For more
                information, read our{" "}
                <Link
                  href="/friend-finder/disclaimer"
                  className="text-indigo-600 dark:text-indigo-400 underline font-semibold"
                >
                  Friend Finder Data Sharing Disclaimer
                </Link>
                .
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-xl font-black tracking-tight text-slate-900 dark:text-white">
                Other Features You Choose to Use
              </h2>
              <p>
                <strong>Cab share</strong> saves your name, registration number, phone number and trips.{" "}
                <strong>Friends and timetable sharing</strong> save your name, registration number and the timetable you
                share. <strong>Notifications</strong> save an address for your browser so we can reach it. Question
                papers you upload are saved too.
              </p>
              <p>To have this data deleted, write to the address at the end of this page.</p>
            </section>

            <section className="space-y-2">
              <h2 className="text-xl font-black tracking-tight text-slate-900 dark:text-white">College Bus Lists</h2>
              <p>
                Our transport admins can upload the student list of a bus route: registration number, application number
                and stop. A list can include you <strong>even if you never used the bus pages</strong>. Other students
                cannot see it. To be removed, write to the address at the end of this page.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-xl font-black tracking-tight text-slate-900 dark:text-white">Cookies & Analytics</h2>
              {umamiConfigured() ? (
                <p>
                  We count which pages and features are used with <strong>Umami</strong>, which runs on our own server.
                  It receives the pages and features you open, your device and browser type, and a rough location worked
                  out from your network address. It does not keep the address itself. <strong>PostHog</strong> receives
                  error reports, page speed, feedback and support chats. <strong>Google Analytics</strong> also counts
                  visits. We do not send your name, registration number, passwords, marks or attendance with usage
                  analytics.
                </p>
              ) : (
                <p>
                  We use <strong>PostHog</strong> and <strong>Google Analytics</strong> to see which features are used
                  and to find errors. They receive the pages and features you open, your device and browser type, and
                  error reports. We do not send your name, registration number, passwords, marks or attendance with
                  usage analytics.
                </p>
              )}
              <p>
                {umamiConfigured() ? "Umami and PostHog file" : "PostHog files"} your usage under a{" "}
                <strong>code</strong>, with your admission year, branch, semester, whether you are a hosteller or day
                scholar, and some app settings. Our server makes the code from your VTOP ID using a secret key, so it
                stays the same on all your devices but does not show who you are. Someone with that key could work out
                which code belongs to a student. We keep the key on our server and do not use it for this. Google
                Analytics uses a random ID instead.
              </p>
              <p>
                Earlier versions of the app did send your name, registration number and application number to PostHog.
                This version stops that and clears them from analytics on your device.
              </p>
              <p>We do not sell your data.</p>
            </section>

            <section className="space-y-2">
              <h2 className="text-xl font-black tracking-tight text-slate-900 dark:text-white">Feedback</h2>
              <p>
                Feedback is sent with your code, not your name or registration number. If you enter an email address, it
                goes with the feedback so that we can reply, and we will then know the feedback and that code are yours.
                If you choose to add a screen recording, it shows what was on your screen. Passwords are hidden.
                Feedback is handled through PostHog.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-xl font-black tracking-tight text-slate-900 dark:text-white">Notifications</h2>
              <p>
                The app may send push notifications if you opt in. You can disable push notifications at any time
                through your browser settings.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-xl font-black tracking-tight text-slate-900 dark:text-white">Local Storage</h2>
              <p>
                Settings, preferences, and any cached data are stored using your browser’s local storage mechanism. This
                data stays on your device apart from the uses described above, and can be cleared manually at any time
                from within the app.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-xl font-black tracking-tight text-slate-900 dark:text-white">Open Source</h2>
              <p>
                <strong>AmazeCC</strong> is an <strong>open-source project</strong> created for learning and
                experimentation purposes. The source code is publicly available, and anyone is welcome to explore,
                modify, or contribute improvements through the project’s GitHub repository.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-xl font-black tracking-tight text-slate-900 dark:text-white">Contact</h2>
              <p>
                For any concerns or questions about this Privacy Policy, you can reach out to the developer at{" "}
                <strong>sugeeth2007@gmail.com</strong>.
              </p>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
