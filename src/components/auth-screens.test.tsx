/**
 * Login module test cases (TC-L*, TC-S*, TC-F* in TEST-CASES.md).
 * Firebase is mocked at the `@/lib/auth` boundary so the screens are tested exactly as a user uses them.
 */
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthError } from "@/lib/authErrors";
import { MSG } from "@/lib/messages";

const push = vi.fn();
let searchParams = new URLSearchParams();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
  useSearchParams: () => searchParams,
}));

const signIn = vi.fn();
const signUp = vi.fn();
const resendVerification = vi.fn();
const requestPasswordReset = vi.fn();
const logOut = vi.fn();
vi.mock("@/lib/auth", () => ({
  logOut: (...a: unknown[]) => logOut(...a),
  signIn: (...a: unknown[]) => signIn(...a),
  signUp: (...a: unknown[]) => signUp(...a),
  resendVerification: (...a: unknown[]) => resendVerification(...a),
  requestPasswordReset: (...a: unknown[]) => requestPasswordReset(...a),
}));

// After Firebase accepts the login the form asks the API where to send the student (GET /api/auth/me).
const getMe = vi.fn();
vi.mock("@/lib/api", async (orig) => ({ ...(await orig<typeof import("@/lib/api")>()), getMe: (...a: unknown[]) => getMe(...a), getHealth: vi.fn().mockResolvedValue({ status: "ok" }) }));
vi.mock("@/lib/query", () => ({ clearQueries: vi.fn() }));

const { LoginForm } = await import("./LoginForm");
const { default: SignupPage } = await import("@/app/signup/page");
const { default: ForgotPasswordPage } = await import("@/app/forgot-password/page");

beforeEach(() => {
  vi.clearAllMocks();
  searchParams = new URLSearchParams();
});

async function fillLogin(email: string, password: string) {
  const user = userEvent.setup();
  render(<LoginForm />);
  if (email) await user.type(screen.getByLabelText("Email"), email);
  if (password) await user.type(screen.getByLabelText("Password"), password);
  await user.click(screen.getByRole("button", { name: "Log in" }));
  return user;
}

describe("Login screen", () => {
  it("TC-L01 empty form shows 'required' on both fields and does not call Firebase", async () => {
    await fillLogin("", "");
    expect(screen.getAllByText(MSG.required)).toHaveLength(2);
    expect(screen.getByLabelText("Email")).toHaveAttribute("aria-invalid", "true");
    expect(signIn).not.toHaveBeenCalled();
  });

  it("TC-L02 wrong email format is rejected", async () => {
    await fillLogin("student.example.com", "Secret123");
    expect(screen.getByText(MSG.invalidEmail)).toBeInTheDocument();
    expect(signIn).not.toHaveBeenCalled();
  });

  it("TC-L03 missing @domain part is rejected", async () => {
    await fillLogin("student@", "Secret123");
    expect(screen.getByText(MSG.invalidEmail)).toBeInTheDocument();
    expect(signIn).not.toHaveBeenCalled();
  });

  it("TC-L04 wrong email or password shows MSG-01 and clears the password", async () => {
    signIn.mockRejectedValueOnce(new AuthError("auth/invalid-credential", MSG.wrongCredentials));
    await fillLogin("student@example.com", "WrongPass1");
    expect(await screen.findByRole("alert")).toHaveTextContent(MSG.wrongCredentials);
    expect(screen.getByLabelText("Password")).toHaveValue("");
    expect(screen.getByLabelText("Email")).toHaveValue("student@example.com");
    expect(push).not.toHaveBeenCalled();
  });

  it("TC-L05 too many attempts shows MSG-02", async () => {
    signIn.mockRejectedValueOnce(new AuthError("auth/too-many-requests", MSG.tooManyAttempts));
    await fillLogin("student@example.com", "WrongPass1");
    expect(await screen.findByRole("alert")).toHaveTextContent(MSG.tooManyAttempts);
  });

  it("TC-L06 unverified email is blocked and the link can be resent", async () => {
    signIn.mockRejectedValueOnce(new AuthError("app/email-not-verified", MSG.notVerified));
    resendVerification.mockResolvedValueOnce(undefined);
    const user = await fillLogin("student@example.com", "Secret123");
    expect(await screen.findByRole("alert")).toHaveTextContent(MSG.notVerified);
    await user.type(screen.getByLabelText("Password"), "Secret123");
    await user.click(screen.getByRole("button", { name: "Resend link" }));
    expect(resendVerification).toHaveBeenCalledWith("student@example.com", "Secret123");
    expect(await screen.findByRole("status")).toHaveTextContent(MSG.verificationResent);
  });

  it("TC-L07 no internet shows MSG-17", async () => {
    signIn.mockRejectedValueOnce(new AuthError("auth/network-request-failed", MSG.network));
    await fillLogin("student@example.com", "Secret123");
    expect(await screen.findByRole("alert")).toHaveTextContent(MSG.network);
  });

  it("TC-L08 valid login of an onboarded student goes to the daily check-in", async () => {
    signIn.mockResolvedValueOnce({ email: "student@example.com", name: "Sara" });
    getMe.mockResolvedValueOnce({ next: "check_in" });
    await fillLogin("  student@example.com ", "Secret123");
    await waitFor(() => expect(push).toHaveBeenCalledWith("/check-in"));
    // Email inputs strip surrounding spaces; auth.signIn also normalizes (trim + lower-case).
    expect(signIn).toHaveBeenCalledWith("student@example.com", "Secret123");
    expect(getMe).toHaveBeenCalledTimes(1);
  });

  it("TC-L09 first login of a new student goes to onboarding", async () => {
    signIn.mockResolvedValueOnce({ email: "new@example.com", name: "New" });
    getMe.mockResolvedValueOnce({ next: "onboarding" });
    await fillLogin("new@example.com", "Secret123");
    await waitFor(() => expect(push).toHaveBeenCalledWith("/onboarding"));
  });

  it("TC-L10 returns to the protected page that was requested", async () => {
    searchParams = new URLSearchParams("next=/habits");
    signIn.mockResolvedValueOnce({ email: "student@example.com", name: "Sara" });
    getMe.mockResolvedValueOnce({ next: "check_in" });
    await fillLogin("student@example.com", "Secret123");
    await waitFor(() => expect(push).toHaveBeenCalledWith("/habits"));
  });

  it("TC-L11 blocks open redirects to other sites", async () => {
    searchParams = new URLSearchParams("next=//evil.example.com");
    signIn.mockResolvedValueOnce({ email: "student@example.com", name: "Sara" });
    getMe.mockResolvedValueOnce({ next: "check_in" });
    await fillLogin("student@example.com", "Secret123");
    await waitFor(() => expect(push).toHaveBeenCalledWith("/check-in"));
  });

  it("TC-L12 button is disabled while logging in (no double submit)", async () => {
    let resolve!: (v: unknown) => void;
    signIn.mockReturnValueOnce(new Promise((r) => (resolve = r)));
    getMe.mockResolvedValueOnce({ next: "check_in" });
    await fillLogin("student@example.com", "Secret123");
    expect(screen.getByRole("button", { name: "Logging in…" })).toBeDisabled();
    resolve({ email: "student@example.com", name: "Sara" });
    await waitFor(() => expect(push).toHaveBeenCalled());
    expect(signIn).toHaveBeenCalledTimes(1);
  });
});

describe("Sign-up screen", () => {
  async function fillSignup(v: { name?: string; email?: string; password?: string; confirm?: string }) {
    const user = userEvent.setup();
    render(<SignupPage />);
    if (v.name) await user.type(screen.getByLabelText("Full name"), v.name);
    if (v.email) await user.type(screen.getByLabelText("Email"), v.email);
    if (v.password) await user.type(screen.getByLabelText("Password"), v.password);
    if (v.confirm) await user.type(screen.getByLabelText("Confirm password"), v.confirm);
    await user.click(screen.getByRole("button", { name: "Create account" }));
  }
  const ok = { name: "Sara Khan", email: "sara@example.com", password: "Secret123", confirm: "Secret123" };

  it("TC-S01 weak password shows MSG-04", async () => {
    await fillSignup({ ...ok, password: "password", confirm: "password" });
    expect(screen.getByText(MSG.weakPassword)).toBeInTheDocument();
    expect(signUp).not.toHaveBeenCalled();
  });

  it("TC-S02 passwords that don't match show MSG-05", async () => {
    await fillSignup({ ...ok, confirm: "Secret124" });
    expect(screen.getByText(MSG.passwordMismatch)).toBeInTheDocument();
    expect(signUp).not.toHaveBeenCalled();
  });

  it("TC-S03 invalid email is rejected", async () => {
    await fillSignup({ ...ok, email: "sara@example" });
    expect(screen.getByText(MSG.invalidEmail)).toBeInTheDocument();
  });

  it("TC-S04 an already registered email shows MSG-03 on the email field", async () => {
    signUp.mockRejectedValueOnce(new AuthError("auth/email-already-in-use", MSG.emailTaken));
    await fillSignup(ok);
    expect(await screen.findByText(MSG.emailTaken)).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toHaveAttribute("aria-invalid", "true");
  });

  it("TC-S05 valid sign-up sends a verification email and shows the confirmation", async () => {
    signUp.mockResolvedValueOnce(undefined);
    await fillSignup(ok);
    expect(await screen.findByText(MSG.accountCreated)).toBeInTheDocument();
    expect(signUp).toHaveBeenCalledWith({ name: "Sara Khan", email: "sara@example.com", password: "Secret123" });
  });
});

describe("Forgot-password screen", () => {
  it("TC-F01 shows the same confirmation for any valid email (no account discovery)", async () => {
    requestPasswordReset.mockResolvedValueOnce(undefined);
    const user = userEvent.setup();
    render(<ForgotPasswordPage />);
    await user.type(screen.getByLabelText("Email"), "nobody@example.com");
    await user.click(screen.getByRole("button", { name: "Send reset link" }));
    expect(await screen.findByRole("status")).toHaveTextContent(MSG.resetSent);
  });

  it("TC-F02 invalid email is rejected before calling Firebase", async () => {
    const user = userEvent.setup();
    render(<ForgotPasswordPage />);
    await user.type(screen.getByLabelText("Email"), "nobody");
    await user.click(screen.getByRole("button", { name: "Send reset link" }));
    expect(screen.getByText(MSG.invalidEmail)).toBeInTheDocument();
    expect(requestPasswordReset).not.toHaveBeenCalled();
  });
});
