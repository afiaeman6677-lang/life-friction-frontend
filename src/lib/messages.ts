/**
 * User-facing auth messages, word-for-word from the SRS (Table 3.6 + FR-01..FR-03).
 * Keep them in sync with backend/app/core/messages.py.
 */
export const MSG = {
  required: "This field is required.",
  invalidEmail: "Please enter a valid email address.",
  wrongCredentials: "Incorrect email or password. Please try again.", // MSG-01
  tooManyAttempts: "Too many failed attempts. Please try again in 15 minutes.", // MSG-02
  emailTaken: "This email is already registered. Try logging in instead.", // MSG-03
  weakPassword: "Password must be at least 8 characters and include a letter and a number.", // MSG-04
  passwordMismatch: "Passwords do not match.", // MSG-05
  resetSent: "If an account exists for this email, a reset link has been sent.", // MSG-06
  linkExpired: "This link has expired. Please request a new one.", // MSG-07
  sessionExpired: "Your session has expired. Please log in again.", // MSG-08
  network: "We couldn't connect. Check your internet connection and try again.", // MSG-17
  server: "Something went wrong on our side. Your data is safe, please try again.", // MSG-18
  accountCreated: "Account created. Check your email to verify your account.",
  notVerified: "Please verify your email first.",
  verificationResent: "We've sent you a new verification link.",
  accountDisabled: "This account has been disabled. Please contact support.",
  nameTooLong: "Name must be 100 characters or fewer.",
  notConfigured: "Login isn't configured yet. Add the Firebase settings to .env.local.",
} as const;
