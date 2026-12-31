import { useQuery } from "@tanstack/react-query";
import { getLoginConfig } from "../lib/api";

/** The profile page in the IAM dashboard, where customers manage their account. */
export function useProfileUrl() {
  const { data } = useQuery({ queryKey: ["config"], queryFn: getLoginConfig, staleTime: Infinity });
  return data && data.issuer + "/dashboard/account/profile";
}
