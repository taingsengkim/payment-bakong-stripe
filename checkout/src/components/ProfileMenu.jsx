import { useEffect, useRef, useState } from "react";
import { useProfile } from "../hooks/useProfile";
import { signOut } from "../lib/auth";
import { displayName } from "../lib/format";

export default function ProfileMenu() {
  const [open, setOpen] = useState(false);
  const { profile, isAdmin, error } = useProfile();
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

  return (
    <div className="profile-menu" ref={menu}>
      <button className="quiet" aria-expanded={open} onClick={() => setOpen(!open)}>My profile</button>
      {open && (
        <section className="profile-card" aria-label="My profile">
          {error && <p role="alert">{error.message}</p>}
          {!profile && !error && <p role="status">Loading your profile…</p>}
          {profile && (
            <>
              <h2>{displayName(profile)}</h2>
              {isAdmin && <span className="count">Admin</span>}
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
