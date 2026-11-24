import { describe, it, expect } from "vitest";
import {
  authFlowReducer,
  initialAuthFlowState,
  type AuthFlowState,
} from "./useAuthFlow";

const base: AuthFlowState = { ...initialAuthFlowState, step: "login" };

describe("authFlowReducer", () => {
  it("starts on the session check", () => {
    expect(initialAuthFlowState.step).toBe("checking");
    expect(initialAuthFlowState.password).toBeNull();
  });

  it("normalises the email", () => {
    const s = authFlowReducer(base, {
      type: "SET_EMAIL",
      email: "  Ravi@Acme.COM ",
    });
    expect(s.email).toBe("ravi@acme.com");
  });

  it("GO clears loading and field errors", () => {
    const dirty: AuthFlowState = {
      ...base,
      loading: true,
      fieldErrors: { password: "bad" },
    };
    const s = authFlowReducer(dirty, { type: "GO", step: "otp" });
    expect(s).toMatchObject({ step: "otp", loading: false, fieldErrors: {} });
  });

  it("FIELD_ERRORS stops the spinner", () => {
    const s = authFlowReducer(
      { ...base, loading: true },
      { type: "FIELD_ERRORS", errors: { otp: "wrong" } },
    );
    expect(s.loading).toBe(false);
    expect(s.fieldErrors.otp).toBe("wrong");
  });

  it("holds and clears the password without touching other state", () => {
    const held = authFlowReducer(
      { ...base, email: "a@b.co" },
      { type: "HOLD_PASSWORD", password: "secret" },
    );
    expect(held.password).toBe("secret");
    expect(held.email).toBe("a@b.co");
    expect(
      authFlowReducer(held, { type: "CLEAR_PASSWORD" }).password,
    ).toBeNull();
  });

  it("RESET returns to the login step with no password", () => {
    const s = authFlowReducer(
      { ...base, step: "otp", password: "x", email: "a@b.co" },
      { type: "RESET" },
    );
    expect(s).toEqual({ ...initialAuthFlowState, step: "login" });
  });

  it("does not mutate the previous state", () => {
    const prev: AuthFlowState = { ...base, fieldErrors: { a: "1" } };
    const frozen = Object.freeze(prev);
    const next = authFlowReducer(frozen, { type: "GO", step: "otp" });
    expect(prev.step).toBe("login");
    expect(next).not.toBe(prev);
  });
});
