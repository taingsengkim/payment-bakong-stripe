import { ArrowUpRight, ChevronDown, LogOut, UserRound } from "lucide-react";
import { useRef } from "react";
import { useProfile } from "../hooks/useProfile";
import { useProfileUrl } from "../hooks/useProfileUrl";
import { signOut } from "../lib/auth";
import { displayName } from "../lib/format";
import { useText } from "../lib/i18n";
import Avatar from "./Avatar";
import ErrorMessage from "./ErrorMessage";

export default function ProfileMenu() {
  const t = useText();
  const { profile, isAdmin, error } = useProfile();
  const profileUrl = useProfileUrl();
  const menu = useRef(null);
  const name = profile ? displayName(profile) : t.account;

  return (
    <>
      <button className="profile-button" popoverTarget="account-menu" aria-label={t.accountMenu(name)}>
        <Avatar name={name} url={profile?.pictureUrl} />
        <ChevronDown aria-hidden="true" />
      </button>
      <div id="account-menu" className="menu" popover="auto" ref={menu}>
        <div className="menu-name">
          <Avatar name={name} url={profile?.pictureUrl} large />
          <p>{name}{isAdmin && <span className="badge">{t.admin}</span>}</p>
        </div>
        {error && <ErrorMessage>{error.message}</ErrorMessage>}
        {profileUrl && (
          <a href={profileUrl} target="_blank" rel="noopener" onClick={() => menu.current.hidePopover()}>
            <UserRound aria-hidden="true" />{t.viewProfile}<ArrowUpRight className="end" aria-hidden="true" />
          </a>
        )}
        <button onClick={signOut}><LogOut aria-hidden="true" />{t.signOut}</button>
      </div>
    </>
  );
}
