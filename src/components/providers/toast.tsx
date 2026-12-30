"use client";

import { CircleCheck, TriangleAlert } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { errorMessage } from "@/lib/errors";

type Toast = { id: number; text: string; tone: "success" | "error" };
type ToastApi = { success: (text: string) => void; error: (cause: unknown) => void };

const ToastContext = createContext<ToastApi | null>(null);

export function useToast() {
  const value = useContext(ToastContext);
  if (!value) throw new Error("useToast must be used inside ToastProvider");
  return value;
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const [api] = useState<ToastApi>(() => {
    let id = 0;
    return {
      success: (text) => setToast({ id: ++id, text, tone: "success" }),
      error: (cause) => setToast({ id: ++id, text: typeof cause === "string" ? cause : errorMessage(cause), tone: "error" }),
    };
  });
  const dismiss = useCallback(() => setToast(null), []);

  return (
    <ToastContext value={api}>
      {children}
      <div aria-live="polite">{toast && <ToastMessage key={toast.id} toast={toast} onDone={dismiss} />}</div>
    </ToastContext>
  );
}

function ToastMessage({ toast, onDone }: { toast: Toast; onDone: () => void }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // The popover top layer keeps toasts above open dialogs.
    ref.current?.showPopover?.();
    const id = setTimeout(onDone, toast.tone === "error" ? 4000 : 2500);
    return () => clearTimeout(id);
  }, [onDone, toast.tone]);

  const Icon = toast.tone === "error" ? TriangleAlert : CircleCheck;
  return (
    <div
      ref={ref}
      popover="manual"
      onClick={onDone}
      className="sheet fixed inset-x-4 top-[max(1rem,env(safe-area-inset-top))] bottom-auto mx-auto w-auto max-w-sm rounded-2xl border border-line bg-raised p-3 text-sm font-medium text-zinc-50 shadow-xl"
    >
      <span className="flex items-center gap-2.5">
        <Icon className={`size-5 shrink-0 ${toast.tone === "error" ? "text-amber-400" : "text-emerald-400"}`} aria-hidden />
        {toast.text}
      </span>
    </div>
  );
}
