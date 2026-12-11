"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { LogOutIcon, UploadIcon, UserIcon } from "../shared/Icons";
import { ToastMessage } from "../shared/ToastMessage";
import { ThemeToggle } from "./ThemeToggle";

export function Topbar({
  email,
  displayName,
  workspaceName,
}: {
  email: string;
  displayName?: string | null;
  workspaceName: string;
}) {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [toast, setToast] = useState<{
    message: string;
    variant: "success" | "error";
  } | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const storageKey = `vl-avatar:${email.toLowerCase()}`;
  const resolvedDisplayName = displayName?.trim() || email.split("@")[0];

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(storageKey);
      if (saved) setAvatarUrl(saved);
    } catch {
      // Ignore storage errors
    }
  }, [storageKey]);

  useEffect(() => {
    if (!menuOpen) return;
    function handleOutsideClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    function handleEscape(e: KeyboardEvent) {
      if (e.key === "Escape") setMenuOpen(false);
    }
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [menuOpen]);

  function handlePhotoSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setToast({ message: "Please select an image file.", variant: "error" });
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : null;
      if (!result) return;

      const img = new Image();
      img.onload = () => {
        const size = 160;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

        const dataUrl = canvas.toDataURL("image/jpeg", 0.86);
        try {
          window.localStorage.setItem(storageKey, dataUrl);
          setAvatarUrl(dataUrl);
          setToast({ message: "Profile photo updated.", variant: "success" });
        } catch {
          setToast({
            message: "Could not save photo in browser storage.",
            variant: "error",
          });
        }
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  }

  function handleRemovePhoto() {
    try {
      window.localStorage.removeItem(storageKey);
    } catch {
      // Ignore
    }
    setAvatarUrl(null);
    setToast({ message: "Profile photo removed.", variant: "success" });
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <header className="vl-topbar">
      <div>
        <strong style={{ color: "var(--text)" }}>{workspaceName}</strong>
      </div>

      <div className="vl-row" style={{ gap: "10px" }}>
        <ThemeToggle />

        <div className="vl-account-wrap" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            className="vl-account-trigger"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            aria-label="Account menu"
            title={resolvedDisplayName}
          >
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={resolvedDisplayName}
                className="vl-avatar-img"
              />
            ) : (
              <UserIcon size={18} />
            )}
          </button>

          {menuOpen && (
            <div className="vl-account-menu" role="menu">
              <div className="vl-account-menu-header">
                <div className="vl-account-avatar-lg">
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt={resolvedDisplayName}
                      className="vl-avatar-img"
                    />
                  ) : (
                    <UserIcon size={20} />
                  )}
                </div>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div
                    style={{
                      fontWeight: 700,
                      color: "var(--text)",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {resolvedDisplayName}
                  </div>
                  <div
                    className="vl-muted"
                    style={{
                      fontSize: "0.78rem",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {email}
                  </div>
                </div>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoSelected}
                hidden
              />

              <div className="vl-row" style={{ gap: "8px" }}>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="vl-btn"
                  style={{ flex: 1, fontSize: "0.82rem" }}
                >
                  <UploadIcon size={14} />
                  <span>{avatarUrl ? "Change photo" : "Upload photo"}</span>
                </button>
                {avatarUrl && (
                  <button
                    type="button"
                    onClick={handleRemovePhoto}
                    className="vl-btn vl-btn-danger"
                    style={{ fontSize: "0.82rem", padding: "8px 10px" }}
                  >
                    Remove
                  </button>
                )}
              </div>

              <div className="vl-account-divider" />

              <button
                type="button"
                onClick={handleLogout}
                className="vl-btn vl-btn-danger"
                style={{ width: "100%", justifyContent: "center" }}
                role="menuitem"
              >
                <LogOutIcon size={15} />
                <span>Sign out</span>
              </button>
            </div>
          )}
        </div>
      </div>

      <ToastMessage
        message={toast?.message ?? null}
        variant={toast?.variant ?? "success"}
        onDismiss={() => setToast(null)}
      />
    </header>
  );
}
