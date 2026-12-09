import { Check, Clock3, Download, ScanLine, Smartphone } from "lucide-react";

import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";
import { siteConfig } from "@/lib/site-config";

const benefitCards = [
  {
    title: "One QR code",
    description:
      "Clock in and out from one shared station without handing out logins.",
    icon: ScanLine,
  },
  {
    title: "Works in the browser",
    description:
      "Staff scan on the device you already keep on-site. No app install required.",
    icon: Smartphone,
  },
  {
    title: "Live shift visibility",
    description:
      "Managers can see who is on shift right now without chasing paper timesheets.",
    icon: Clock3,
  },
  {
    title: "Payroll-ready export",
    description:
      "Export clean attendance totals for salary calculation and bookkeeping.",
    icon: Download,
  },
];

const businessHighlights = [
  "Payroll-ready CSV export",
  "Setup in under 5 minutes",
  "Secure manager and owner sign-in",
  "No monthly per-user fees",
  "Perfect for retail and hospitality",
];

const previewStats = [
  { label: "On shift", value: "12" },
  { label: "Off shift", value: "5" },
  { label: "This week", value: "59.85 h" },
];

const previewShifts = [
  { name: "Nora Kim", time: "Clocked in 8:57 AM" },
  { name: "Marco Diaz", time: "Clocked in 9:08 AM" },
  { name: "Kim Tran", time: "Clocked in 9:12 AM" },
];

const wrap = "mx-auto w-full max-w-[1200px] px-5 sm:px-8";
const control =
  "inline-flex items-center justify-center whitespace-nowrap rounded-lg font-semibold transition-colors";
const button = `${control} min-h-[48px] px-5 text-[15px]`;
const small = `${control} min-h-[44px] px-3 text-sm sm:px-4 sm:text-[15px]`;
const fill = "bg-primary text-white hover:bg-primary-dark";
const outline =
  "border border-border-strong bg-surface text-foreground hover:bg-background";
const primary = `${button} ${fill}`;
const secondary = `${button} ${outline}`;
const heading = "font-display font-bold tracking-[-0.02em] text-foreground";

function BookDemo({ className = primary }: { className?: string }) {
  return (
    <a
      href={siteConfig.DEMO_BOOKING_URL}
      target="_blank"
      rel="noreferrer"
      className={className}
    >
      Book Demo
    </a>
  );
}

export default function Home() {
  return (
    <div className="min-h-screen bg-surface text-foreground">
      <header className="border-b border-surfacestroke bg-surface">
        <div
          className={`${wrap} flex min-h-[68px] items-center justify-between gap-3`}
        >
          <BrandMark />
          <nav aria-label="Main" className="flex items-center gap-1.5 sm:gap-2">
            <a
              href="#features"
              className="hidden px-3 text-[15px] font-medium text-text-muted hover:text-foreground md:inline"
            >
              Features
            </a>
            <a
              href="#businesses"
              className="hidden px-3 text-[15px] font-medium text-text-muted hover:text-foreground md:inline"
            >
              Who it&apos;s for
            </a>
            <Link href="/stores" className={`${small} ${outline}`}>
              Sign in
            </Link>
            <BookDemo className={`${small} ${fill}`} />
          </nav>
        </div>
      </header>

      <main>
        <section className="border-b border-surfacestroke bg-background">
          <div
            className={`${wrap} flex flex-col gap-10 py-10 sm:py-16 lg:flex-row lg:items-center lg:gap-14 lg:py-20`}
          >
            <div className="flex min-w-0 flex-col gap-5 lg:flex-1">
              <span className="self-start rounded-full bg-primary/10 px-3 py-1 text-[13px] font-semibold text-primary">
                QR time tracking
              </span>
              <h1
                className={`${heading} text-[2.4rem] leading-[1.08] tracking-[-0.03em] sm:text-5xl lg:text-[3.5rem]`}
              >
                Time tracking that stays simple
              </h1>
              <p className="max-w-[520px] text-base leading-relaxed text-text-muted sm:text-lg">
                Staff scan a QR code to clock in and out. Managers get live
                visibility and payroll-ready totals without apps, logins, or
                paper timesheets.
              </p>
              <div className="flex flex-wrap gap-3">
                <BookDemo />
                <a href={siteConfig.CONTACT_EMAIL} className={secondary}>
                  Contact
                </a>
              </div>
              <p className="text-sm text-text-muted">
                Built for small teams that need clearer attendance and easier
                payroll handoff.
              </p>
            </div>

            <figure
              aria-label="QRShift manager dashboard"
              className="m-0 min-w-0 overflow-hidden rounded-xl border border-surfacestroke bg-surface lg:flex-[1.25]"
            >
              <div
                className="flex gap-1.5 border-b border-surfacestroke px-3.5 py-3"
                aria-hidden="true"
              >
                {[0, 1, 2].map((dot) => (
                  <span
                    key={dot}
                    className="h-2.5 w-2.5 rounded-full bg-surfacestroke"
                  />
                ))}
              </div>
              <div className="flex">
                <div className="hidden w-[150px] shrink-0 flex-col gap-1 border-r border-surfacestroke p-2.5 text-[13px] sm:flex">
                  <p className="px-2 pb-2.5 font-semibold">Main Cafe</p>
                  <p className="rounded-md bg-primary/10 p-2 font-semibold text-primary">
                    Dashboard
                  </p>
                  <p className="p-2 text-text-muted">Reports</p>
                  <p className="p-2 text-text-muted">Roster</p>
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-3 bg-background p-4">
                  <div className="grid grid-cols-3 gap-2.5">
                    {previewStats.map((stat) => (
                      <div
                        key={stat.label}
                        className="rounded-xl border border-surfacestroke bg-surface px-3 py-2.5"
                      >
                        <p className="text-[11px] text-text-muted">
                          {stat.label}
                        </p>
                        <p className="font-display text-lg font-semibold sm:text-2xl">
                          {stat.value}
                        </p>
                      </div>
                    ))}
                  </div>
                  <div className="rounded-xl border border-surfacestroke bg-surface text-[13px]">
                    <p className="flex items-center justify-between border-b border-surfacestroke px-3 py-2.5 font-semibold">
                      On shift now
                      <span className="text-xs text-primary">Export CSV</span>
                    </p>
                    {previewShifts.map((shift) => (
                      <p
                        key={shift.name}
                        className="flex justify-between gap-3 border-b border-surfacestroke px-3 py-2.5 last:border-b-0"
                      >
                        <span>{shift.name}</span>
                        <span className="text-text-muted">{shift.time}</span>
                      </p>
                    ))}
                  </div>
                </div>
              </div>
            </figure>
          </div>
        </section>

        <section
          id="features"
          className={`${wrap} flex flex-col gap-9 py-12 sm:py-20`}
        >
          <div className="flex max-w-[640px] flex-col gap-3">
            <h2
              className={`${heading} text-[1.75rem] leading-tight sm:text-[2.4rem]`}
            >
              Simple for staff. Clear for managers.
            </h2>
            <p className="text-base leading-relaxed text-text-muted sm:text-[17px]">
              QRShift focuses on the parts that matter most: clocking in
              quickly, seeing who is working, and exporting hours cleanly.
            </p>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            {benefitCards.map(({ title, description, icon: Icon }) => (
              <article
                key={title}
                className="flex flex-col gap-2.5 rounded-xl border border-surfacestroke bg-surface p-6"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="text-[17px] font-semibold">{title}</h3>
                <p className="text-[15px] leading-relaxed text-text-muted">
                  {description}
                </p>
              </article>
            ))}
          </div>
        </section>

        <section
          id="businesses"
          className="border-y border-surfacestroke bg-background"
        >
          <div
            className={`${wrap} flex flex-col gap-10 py-12 sm:py-20 lg:flex-row lg:items-center lg:gap-14`}
          >
            <div className="flex min-w-0 flex-col gap-5 lg:flex-1">
              <h2
                className={`${heading} text-[1.75rem] leading-tight sm:text-[2.4rem]`}
              >
                Built for businesses like yours
              </h2>
              <p className="text-base leading-relaxed text-text-muted sm:text-[17px]">
                Whether you run a coffee shop, retail store, or restaurant,
                QRShift makes time tracking effortless for you and your team.
              </p>
              <ul className="grid gap-3 text-[15px] sm:grid-cols-2 sm:gap-x-6">
                {businessHighlights.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <Check
                      className="mt-0.5 h-[18px] w-[18px] shrink-0 stroke-[2.5] text-success"
                      aria-hidden="true"
                    />
                    {item}
                  </li>
                ))}
              </ul>
              <BookDemo className={`${primary} self-start`} />
            </div>

            <figure className="m-0 flex justify-center lg:w-[380px]">
              <div className="flex w-[300px] flex-col items-center gap-3.5 rounded-xl border border-surfacestroke bg-surface p-7">
                <p className="text-[13px] font-semibold text-text-muted">
                  Main Cafe
                </p>
                <svg
                  width="200"
                  height="200"
                  viewBox="0 0 25 25"
                  shapeRendering="crispEdges"
                  role="img"
                  aria-label="Sample QR code"
                >
                  <g className="fill-foreground">
                    <path d="M0 0h7v7H0zM18 0h7v7h-7zM0 18h7v7H0z" />
                    <path
                      className="fill-surface"
                      d="M1 1h5v5H1zM19 1h5v5h-5zM1 19h5v5H1z"
                    />
                    <path d="M2 2h3v3H2zM20 2h3v3h-3zM2 20h3v3H2zM9 1h1v1H9zM11 0h2v2h-2zM14 2h2v1h-2zM9 4h3v1H9zM13 5h1v2h-1zM15 4h1v1h-1zM10 8h2v1h-2zM0 9h2v1H0zM4 9h3v2H4zM8 10h1v1H8zM12 10h3v1h-3zM17 9h2v1h-2zM20 8h1v3h-1zM22 10h3v1h-3zM1 12h2v1H1zM5 13h2v1H5zM9 12h1v2H9zM11 13h2v1h-2zM15 12h1v1h-1zM18 13h3v1h-3zM23 12h1v2h-1zM8 15h3v1H8zM13 15h2v2h-2zM17 16h1v1h-1zM19 15h2v1h-2zM22 16h2v1h-2zM9 18h1v2H9zM11 19h3v1h-3zM15 18h2v1h-2zM19 18h1v1h-1zM21 19h3v1h-3zM8 22h2v1H8zM12 21h1v2h-1zM14 23h3v1h-3zM18 21h2v1h-2zM21 22h1v3h-1zM23 23h2v1h-2z" />
                  </g>
                </svg>
                <p className="text-[15px] font-semibold">Scan to clock in</p>
              </div>
            </figure>
          </div>
        </section>

        <section className={`${wrap} py-12 sm:py-20`}>
          <div className="flex flex-col gap-6 rounded-2xl bg-foreground p-7 sm:p-12 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex max-w-xl flex-col gap-3">
              <h2 className="font-display text-[1.6rem] font-bold leading-tight tracking-[-0.02em] text-white sm:text-[2.1rem]">
                Make payroll-ready time tracking feel lighter.
              </h2>
              <p className="text-base leading-relaxed text-white/75">
                QRShift keeps clocking simple for staff and gives managers
                cleaner visibility when it is time to review hours.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <BookDemo />
              <a
                href={siteConfig.CONTACT_EMAIL}
                className={`${button} border border-white/30 text-white hover:bg-white/10`}
              >
                Contact
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-surfacestroke">
        <div
          className={`${wrap} flex flex-wrap justify-between gap-3 py-6 text-sm text-text-muted`}
        >
          <span>© 2026 QRShift</span>
          <Link href="/stores" className="hover:text-foreground">
            Sign in
          </Link>
        </div>
      </footer>
    </div>
  );
}
