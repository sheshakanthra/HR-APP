import { useFeedback } from "../components/Feedback";

export function useCopyEmail() {
  const { done, failed } = useFeedback();
  return async (email: string) => {
    try {
      await navigator.clipboard.writeText(email);
      done("Email address copied", email);
    } catch {
      failed("The browser blocked copying", `Select the address to copy it yourself: ${email}`);
    }
  };
}
