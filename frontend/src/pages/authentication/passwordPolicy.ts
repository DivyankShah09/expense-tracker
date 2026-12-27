export const passwordRequirements = "Use 8–15 characters with an uppercase letter, a lowercase letter, a number and at least one of !@#$%^&*.";

export function passwordError(password: string, confirmation: string) {
  if (!/^(?=.*\d)(?=.*[!@#$%^&*])(?=.*[a-z])(?=.*[A-Z]).{8,15}$/.test(password)) return passwordRequirements;
  if (password !== confirmation) return "Passwords do not match.";
  return "";
}
