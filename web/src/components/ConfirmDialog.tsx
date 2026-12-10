"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type ConfirmOptions = { title: string; body?: string; confirmLabel: string; danger?: boolean };
type ConfirmRequest = ConfirmOptions & { resolve: (ok: boolean) => void };

export function useConfirm() {
  const [request, setRequest] = useState<ConfirmRequest | null>(null);

  const confirm = useCallback(
    (options: ConfirmOptions) => new Promise<boolean>((resolve) => setRequest({ ...options, resolve })),
    [],
  );

  const dialog = request ? (
    <ConfirmDialog
      {...request}
      onClose={(ok) => {
        request.resolve(ok);
        setRequest(null);
      }}
    />
  ) : null;

  return [confirm, dialog] as const;
}

function ConfirmDialog({ title, body, confirmLabel, danger, onClose }: ConfirmOptions & { onClose: (ok: boolean) => void }) {
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    cancelRef.current?.focus();
    return () => opener?.focus();
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby={body ? "confirm-body" : undefined}
        onKeyDown={(event) => {
          if (event.key === "Escape") onClose(false);
        }}
        className="w-full max-w-md space-y-4 rounded-xl border border-surfacestroke bg-surface p-5"
      >
        <h2 id="confirm-title" className="break-words text-lg font-bold text-foreground">
          {title}
        </h2>
        {body ? (
          <p id="confirm-body" className="text-sm text-text-muted">
            {body}
          </p>
        ) : null}
        <div className="flex justify-end gap-3">
          <button
            ref={cancelRef}
            type="button"
            onClick={() => onClose(false)}
            className="min-h-[44px] rounded-lg border border-surfacestroke px-4 text-sm font-semibold"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onClose(true)}
            className={`min-h-[44px] rounded-lg px-4 text-sm font-semibold text-white ${danger ? "bg-error" : "bg-primary"}`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
