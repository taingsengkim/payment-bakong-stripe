import SignInCard from "../components/SignInCard";
import { readJson } from "../lib/storage";

export default function SignInPage() {
  return <SignInCard error={readJson("sign_in_error", "")} />;
}
