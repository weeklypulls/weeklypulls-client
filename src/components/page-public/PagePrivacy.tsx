import privacy from "./policies/privacy.md?raw";
import PolicyPage from "./PolicyPage";

export default function PagePrivacy() {
  return <PolicyPage markdown={privacy} />;
}
