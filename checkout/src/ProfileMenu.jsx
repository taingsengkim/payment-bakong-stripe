import React, { useEffect, useRef, useState } from "react";
import { shopRequest } from "./api";

export const displayName = (profile) =>
  [profile.givenName, profile.familyName].filter(Boolean).join(" ") || profile.username;

export function signOut() {
  // Also clears the cart and order details, so the next person on this browser starts fresh.
  sessionStorage.clear();
  location.assign("/checkout/");
}

export default function ProfileMenu() {
  const [open, setOpen] = useState(false);
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState("");
  const menu = useRef(null);

  useEffect(() => {
    if (!open) return;
    const close = (event) => {
      if (event.type === "keydown" ? event.key === "Escape" : !menu.current.contains(event.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  function toggle() {
    setOpen(!open);
    if (open || profile) return;
    setError("");
    shopRequest("/me").then(setProfile).catch((err) => setError(err.message));
  }

  return (
    <div className="profile-menu" ref={menu}>
      <button className="quiet" aria-expanded={open} onClick={toggle}>My profile</button>
      {open && (
        <section className="profile-card" aria-label="My profile">
          {error && <p role="alert">{error}</p>}
          {!profile && !error && <p role="status">Loading your profile…</p>}
          {profile && (
            <>
              <h2>{displayName(profile)}</h2>
              {profile.productAdmin && <span className="count">Admin</span>}
              <dl>
                <dt>Username</dt><dd>{profile.username}</dd>
                <dt>Email</dt><dd>{profile.email || "Not provided"}</dd>
                <dt>Customer ID</dt><dd>{profile.id}</dd>
              </dl>
            </>
          )}
          <button className="secondary" onClick={signOut}>Sign out</button>
        </section>
      )}
    </div>
  );
}
