import { useQuery } from "@tanstack/react-query";
import { getProfile } from "../lib/api";
import { useSignedIn } from "../lib/session";

export function useProfile() {
  const signedIn = useSignedIn();
  const query = useQuery({
    queryKey: ["profile"], queryFn: getProfile, enabled: signedIn, staleTime: Infinity,
  });
  const profile = signedIn ? query.data : undefined;
  return { signedIn, profile, isAdmin: Boolean(profile?.productAdmin), error: signedIn ? query.error : null };
}
