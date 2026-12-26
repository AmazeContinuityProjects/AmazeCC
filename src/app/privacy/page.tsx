"use client";

import Link from "next/link";
import LegalLayout, { type LegalSection } from "@/components/custom/legal/LegalLayout";

/*
 * Every statement here was checked against the code on 2026-12-23
 * (frontend + amazecc-api). If you change how data flows, update this page in
 * the same change. Sources:
 *   - credentials vault: src/lib/credentialVault.ts (AES-GCM, this browser)
 *   - VTOP sign-in relay: api/src/app/api/login/route.ts (password passed to
 *     VTOP, not stored)
 *   - class statistics: api/src/lib/marksStats.ts (running averages only)
 *   - analytics: src/lib/posthog.ts (a private code made by our server,
 *     never a name or registration number;
 *     autocapture off, session recording off unless you start a bug
 *     recording), Google Analytics in src/app/layout.tsx
 *   - server tables: social_*, cabshare_*, push_subscriptions,
 *     papers_archive/qbank_*, gorobo_*, club_* in amazecc-api
 */

const sections: LegalSection[] = [
  {
    id: "on-device",
    title: "What stays on your device",
    body: (
      <>
        <p>
          Your VTOP user ID and password are saved <strong>encrypted in this browser</strong> (AES-GCM, with a key that
          cannot be read out of the browser), so you do not have to sign in every time.
        </p>
        <p>
          The academic data AmazeCC fetches for you (attendance, marks, grades, timetable, exams, payments and so on),
          your settings, and the app&rsquo;s cache are stored in this browser&rsquo;s local storage. Signing out, or
          clearing this site&rsquo;s data in your browser, removes all of it.
        </p>
        <p>
          Your VTOP photo is kept on this device too, and is only shown if you turn on &ldquo;Show my VTOP photo&rdquo;
          in Settings; otherwise the AmazeCC logo is shown.
        </p>
      </>
    ),
  },
  {
    id: "sign-in",
    title: "How signing in works",
    body: (
      <>
        <p>
          VTOP has no public API, so the AmazeCC server signs in to VTOP for you. When you sign in or sync, your VTOP
          user ID and password are sent over an encrypted (HTTPS) connection to the AmazeCC server, which passes them to
          VTOP, solves the captcha, and returns your data to your device.
        </p>
        <p>
          The server <strong>does not save your VTOP password</strong>. The data it fetches is sent back to you; it is
          not kept in a database except for the features listed in &ldquo;What the AmazeCC server keeps&rdquo; below.
        </p>
        <p>
          <strong>Amaze ID</strong> is an optional AmazeCC account that links your AmazeCC apps. If you create one, your
          account details and the link to your VTOP registration number are stored by AmazeCC.
        </p>
      </>
    ),
  },
  ...(process.env.NEXT_PUBLIC_PRIVATE_SIGNIN === "1"
    ? [
        {
          id: "private-sign-in",
          title: "Private sign-in",
          body: (
            <>
              <p>
                If you turn on <strong>Private sign-in</strong>, your VTOP, Events and Moodle passwords are encrypted in
                your browser and only VIT can open them. They pass through our server, which can&rsquo;t read them. The
                same goes for the list of your other college logins on VTOP.
              </p>
              <p>
                Our server still receives the temporary session VIT gives you after signing in, and uses it to load your
                attendance, marks and other pages. If Private sign-in can&rsquo;t connect, the app tells you. It never
                switches to the usual way by itself.
              </p>
            </>
          ),
        },
      ]
    : []),
  {
    id: "server",
    title: "What the AmazeCC server keeps",
    body: (
      <>
        <p>Only what each feature needs, and, except for the bus lists, only when you use it:</p>
        <ul>
          <li>
            <strong>Friend Finder / Social:</strong> if you choose to share, your name, registration number, the
            sections you are enrolled in and any handles you add, so classmates in the same sections can find you. See
            the <Link href="/friend-finder/disclaimer">Friend Finder disclaimer</Link>.
          </li>
          <li>
            <strong>Cab Share:</strong> your name, registration number, phone number and trips.
          </li>
          <li>
            <strong>Push notifications:</strong> your browser&rsquo;s push address, if you turn notifications on.
            Reminders are encrypted on your device first: our server keeps when to send each one, but can&rsquo;t read
            what it says.
          </li>
          <li>
            <strong>Question papers:</strong> papers you choose to upload to the question bank.
          </li>
          <li>
            <strong>Clubs, events and GoRoBo:</strong> the posts, orders and details you submit there.
          </li>
          <li>
            <strong>College buses:</strong> our transport admins can upload the student list of a bus route:
            registration number, application number and stop. This one can include you even if you never used the bus
            pages. Only our transport admins can change these lists, and other students can&rsquo;t see them. Email us
            to be removed.
          </li>
          <li>
            <strong>Feedback and bug reports:</strong> your message, the email you give (optional) and the technical
            details of the error, so we can reply and fix it.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "library",
    title: "Library login",
    body: (
      <p>
        If you sign in to the library, your card number and password are saved encrypted in this browser. They go
        through our server to VIT&rsquo;s library when you sign in or search, and once a day to update your due dates.
        Our server does not save them; it remembers the library&rsquo;s session for ten minutes.
      </p>
    ),
  },
  {
    id: "unicc",
    title: "UniCC, only with your permission",
    body: (
      <>
        <p>
          <strong>UniCC</strong> is a separate project that we trust but do not run. If our servers do not answer, the
          app asks whether to load your data through it, and remembers if you agree. UniCC then receives your VTOP
          session, which gives access to your VTOP account until the session ends, and your Moodle login if you saved
          one. Your VTOP password is not sent. You can withdraw permission in Settings, under Advanced, then Servers.
        </p>
      </>
    ),
  },
  {
    id: "statistics",
    title: "Class statistics",
    body: (
      <>
        <p>
          To show class averages, the server uses your marks to update class totals. Our database keeps those totals,
          the list of classes you are in, and a scrambled code for each mark so that it is not counted twice. These are
          filed under a scrambled ID made from your registration number, not your name. The marks themselves are not
          saved.
        </p>
      </>
    ),
  },
  {
    id: "analytics",
    title: "Analytics and error tracking",
    body: (
      <>
        <p>
          We use <strong>PostHog</strong> and <strong>Google Analytics</strong> to see which features are used and to
          find errors. They receive the pages and features you open, your device and browser type, and error reports. We
          do not send your name, registration number, passwords, marks or attendance with usage analytics.
        </p>
        <p>
          PostHog files your usage under a <strong>code</strong>, with your admission year, branch, semester, whether
          you are a hosteller or day scholar, and some app settings. Our server makes the code from your VTOP ID using a
          secret key, so it stays the same on all your devices but does not show who you are. Someone with that key
          could work out which code belongs to a student. We keep the key on our server and do not use it for this.
          Google Analytics uses a random ID instead.
        </p>
        <p>
          Earlier versions of the app did send your name, registration number and application number to PostHog. This
          version stops that and clears them from analytics on your device.
        </p>
        <p>We do not sell your data.</p>
      </>
    ),
  },
  {
    id: "feedback",
    title: "Feedback",
    body: (
      <>
        <p>
          Feedback is sent with your code, not your name or registration number. If you enter an email address, it goes
          with the feedback so that we can reply, and we will then know the feedback and that code are yours. If you
          choose to add a screen recording, it shows what was on your screen. Passwords are hidden. Feedback is handled
          through PostHog.
        </p>
      </>
    ),
  },
  {
    id: "other-sites",
    title: "Other services you reach through AmazeCC",
    body: (
      <p>
        Some features talk to other VIT services on your behalf (VTOP, the Events portal, the library, Moodle, VITOL).
        &ldquo;Pay now&rdquo; buttons open the official payment page; AmazeCC never handles payments. Those services
        have their own policies.
      </p>
    ),
  },
  {
    id: "your-choices",
    title: "Your choices",
    body: (
      <ul>
        <li>Sign out or clear this site&rsquo;s data to remove everything stored on your device.</li>
        <li>Hide yourself or delete your Friend Finder profile at any time from Friend Finder.</li>
        <li>Turn push notifications off in Settings or your browser.</li>
        <li>
          To delete data the server keeps for you (Amaze ID, Social, Cab Share, feedback), email us and we will remove
          it.
        </li>
      </ul>
    ),
  },
  {
    id: "open-source",
    title: "Open source",
    body: (
      <p>
        AmazeCC is an open-source student project. Anyone can read the code to check how data is handled. Contributors
        follow the project&rsquo;s license.
      </p>
    ),
  },
  {
    id: "contact",
    title: "Contact",
    body: (
      <p>
        Questions or deletion requests: <a href="mailto:sugeeth2007@gmail.com">sugeeth2007@gmail.com</a>. We will update
        this page when how AmazeCC handles data changes, and change the date above.
      </p>
    ),
  },
];

export default function PrivacyPolicyPage() {
  return (
    <LegalLayout
      active="privacy"
      eyebrow="Privacy"
      title="Privacy policy"
      updated="25 Dec 2026"
      summary={[
        "Your VTOP password is saved encrypted in your browser, and your academic data stays on your device.",
        "To sign in, the AmazeCC server relays your ID and password to VTOP over HTTPS. It does not save your password.",
        "The server only keeps what you choose to share: Friend Finder, Cab Share, uploads, feedback, notifications. Bus route lists are the one exception.",
        "Usage analytics are filed under a private code, never your name or registration number. No ads, nothing sold.",
        "Sign out to clear your device; email us to delete anything on the server.",
      ]}
      sections={sections}
    />
  );
}
