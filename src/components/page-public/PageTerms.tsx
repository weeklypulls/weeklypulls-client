import terms from "./policies/terms.md?raw";
import PolicyPage from "./PolicyPage";

export default function PageTerms() {
  return <PolicyPage markdown={terms} />;
}
