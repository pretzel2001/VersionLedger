"use client";

import { useEffect, useRef } from "react";

export function ToastMessage({
  message,
  variant = "success",
  durationMs = 4000,
  onDismiss,
}: {
  message: string | null;
  variant?: "success" | "error";
  durationMs?: number;
  onDismiss: () => void;
}) {
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;

  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => onDismissRef.current(), durationMs);
    return () => window.clearTimeout(timer);
  }, [message, durationMs]);

  if (!message) return null;

  return (
    <div
      className={`vl-toast ${variant === "error" ? "vl-toast-error" : "vl-toast-success"}`}
      role={variant === "error" ? "alert" : "status"}
    >
      <span>{message}</span>
      <button
        type="button"
        onClick={() => onDismissRef.current()}
        className="vl-toast-close"
        aria-label="Dismiss notification"
      >
        ×
      </button>
    </div>
  );
}
