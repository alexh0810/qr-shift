"use client";

import { useCallback, useEffect, useState } from "react";

import {
  type QrSettings,
  getQrSettings,
  reissueQr,
  resetDisplayKey,
  setQrMode,
  setStoreLocation,
  setStoreTimezone,
} from "@/lib/client-api";
import { useConfirm } from "@/components/ConfirmDialog";
import { readLocation } from "@/lib/geolocation";

const button =
  "inline-flex min-h-[44px] items-center justify-center rounded-lg border border-surfacestroke bg-surface px-4 text-sm font-bold text-foreground transition hover:bg-background disabled:cursor-not-allowed disabled:opacity-70";

export default function QrSettingsPanel({ storeId }: { storeId: string }) {
  const [settings, setSettings] = useState<QrSettings | null>(null);
  const [radius, setRadius] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirm, confirmDialog] = useConfirm();

  const apply = useCallback((next: QrSettings) => {
    setSettings(next);
    setRadius(String(next.radius_m));
  }, []);

  useEffect(() => {
    getQrSettings(storeId).then(apply, (loadError) =>
      setError(loadError instanceof Error ? loadError.message : "Couldn't load QR settings."),
    );
  }, [storeId, apply]);

  const run = async (action: () => Promise<QrSettings | void>, done: string) => {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const next = await action();
      if (next) apply(next);
      setMessage(done);
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const confirmThen = async (
    question: { title: string; body: string; confirmLabel: string },
    action: () => Promise<QrSettings | void>,
    done: string,
  ) => {
    if (await confirm(question)) void run(action, done);
  };

  const saveLocation = (useDevice: boolean) =>
    run(async () => {
      let lat = settings?.lat ?? null;
      let lng = settings?.lng ?? null;
      if (useDevice || lat === null || lng === null) {
        const here = await readLocation(15000);
        if (!here) throw new Error("Couldn't read this device's location. Allow location access and try again.");
        ({ lat, lng } = here);
      }
      return setStoreLocation(storeId, lat, lng, Number(radius));
    }, "Location saved.");

  const zones = settings
    ? Array.from(new Set([settings.timezone ?? "UTC",...(Intl.supportedValuesOf?.("timeZone") ?? [])])).sort()
    : [];

  const displayLink = settings?.display_key
    ? `${window.location.origin}/display/${encodeURIComponent(storeId)}#${settings.display_key}`
    : null;

  return (
    <div className="mt-4 rounded-lg border border-surfacestroke bg-background px-4 py-4">
      <p className="text-xs font-medium text-text-muted">QR code</p>
      {settings ? (
        <>
          <div
            className="mt-3 inline-flex rounded-lg border border-surfacestroke bg-surface p-1"
            role="group"
            aria-label="QR mode"
          >
            {(["printed", "display"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                disabled={busy}
                aria-pressed={settings.qr_mode === mode}
                onClick={() => settings.qr_mode !== mode && void run(() => setQrMode(storeId, mode), "QR mode saved.")}
                className={`min-h-[40px] rounded-md px-4 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-70 ${
                  settings.qr_mode === mode ? "bg-primary text-white" : "text-text-muted hover:text-foreground"
                }`}
              >
                {mode === "printed" ? "Printed QR" : "Display QR"}
              </button>
            ))}
          </div>
          <p className="mt-2 text-sm font-medium text-text-muted">
            {settings.qr_mode === "printed"
              ? "Staff scan a fixed QR you print and put up in the store."
              : "A tablet in the store shows a QR that changes every 30 seconds."}
          </p>

          {displayLink ? (
            <div className="mt-3 text-sm font-medium text-text-muted">
              <p>Open this link on the store tablet. Treat it like a password.</p>
              <input
                readOnly
                aria-label="Display link"
                value={displayLink}
                className="mt-2 h-11 w-full rounded-lg border border-surfacestroke bg-surface px-4 text-sm font-semibold text-foreground"
              />
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  className={button}
                  onClick={() =>
                    navigator.clipboard.writeText(displayLink).then(
                      () => setMessage("Link copied."),
                      () => setError("Couldn't copy. Select the link and copy it."),
                    )
                  }
                >
                  Copy link
                </button>
                <button
                  type="button"
                  disabled={busy}
                  className={button}
                  onClick={() =>
                    confirmThen(
                      {
                        title: "Reset the display link?",
                        body: "The tablet stops working until you open the new link on it.",
                        confirmLabel: "Reset link",
                      },
                      () => resetDisplayKey(storeId),
                      "New display link created.",
                    )
                  }
                >
                  Reset display link
                </button>
                <button
                  type="button"
                  disabled={busy}
                  className={button}
                  onClick={() =>
                    confirmThen(
                      {
                        title: "Reissue the QR?",
                        body: "The display QR changes immediately; printed QR codes keep working.",
                        confirmLabel: "Reissue",
                      },
                      () => reissueQr(storeId),
                      "QR reissued.",
                    )
                  }
                >
                  Reissue QR
                </button>
              </div>
            </div>
          ) : null}

          <div className="mt-4 border-t border-surfacestroke pt-3 text-sm font-medium text-text-muted">
            <p>
              Store location:{" "}
              {settings.has_location
                ? `${settings.lat?.toFixed(5)}, ${settings.lng?.toFixed(5)}`
                : "not set. Clock-ins are not checked against the store location."}
            </p>
            <div className="mt-2 flex flex-wrap items-end gap-2">
              <label className="text-xs font-bold text-text-muted">
                Radius (m)
                <input
                  type="number"
                  min={25}
                  max={1000}
                  step={1}
                  value={radius}
                  onChange={(event) => setRadius(event.target.value)}
                  className="mt-1 block h-11 w-28 rounded-lg border border-surfacestroke bg-surface px-3 text-sm font-semibold text-foreground"
                />
              </label>
              <button type="button" disabled={busy} className={button} onClick={() => void saveLocation(true)}>
                Use my current location
              </button>
              {settings.has_location ? (
                <button type="button" disabled={busy} className={button} onClick={() => void saveLocation(false)}>
                  Save radius
                </button>
              ) : null}
            </div>
            <p className="mt-2">Do this while standing in the store.</p>
          </div>

          <div className="mt-4 border-t border-surfacestroke pt-3 text-sm font-medium text-text-muted">
            <label className="text-xs font-bold text-text-muted">
              Store timezone
              <select
                value={settings.timezone ?? "UTC"}
                disabled={busy}
                onChange={(event) => void run(() => setStoreTimezone(storeId, event.target.value), "Timezone saved.")}
                className="mt-1 block h-11 w-full max-w-xs rounded-lg border border-surfacestroke bg-surface px-3 text-sm font-semibold text-foreground"
              >
                {zones.map((zone) => (
                  <option key={zone} value={zone}>
                    {zone}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </>
      ) : null}
      {message ? (
        <p role="status" className="mt-3 text-sm font-semibold text-foreground">
          {message}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="mt-3 text-sm font-semibold text-error">
          {error}
        </p>
      ) : null}
      {confirmDialog}
    </div>
  );
}
