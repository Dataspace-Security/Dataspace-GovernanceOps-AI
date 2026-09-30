import { useReducer } from "react";

/** Screens of the unified sign-in / sign-up flow, in the order a new user sees them. */
export type AuthStep =
  | "checking" // session lookup on page load
  | "login" // email + (password | OTP) + OAuth, single screen
  | "details" // new account: name, org, phone, password, consents
  | "otp"
  | "onboarding" // signed in but no organisation yet (OAuth first login)
  | "blocked" // signed in but cannot enter any workspace (e.g. no store assigned)
  | "done";

export type FieldErrors = Record<string, string>;

export interface AuthFlowState {
  step: AuthStep;
  email: string;
  /** Kept in memory only until the post-verification sign-in completes. */
  password: string | null;
  loading: boolean;
  fieldErrors: FieldErrors;
}

export type AuthFlowAction =
  | { type: "GO"; step: AuthStep }
  | { type: "SET_EMAIL"; email: string }
  | { type: "HOLD_PASSWORD"; password: string }
  | { type: "CLEAR_PASSWORD" }
  | { type: "LOADING"; loading: boolean }
  | { type: "FIELD_ERRORS"; errors: FieldErrors }
  | { type: "RESET" };

export const initialAuthFlowState: AuthFlowState = {
  step: "checking",
  email: "",
  password: null,
  loading: false,
  fieldErrors: {},
};

export function authFlowReducer(
  state: AuthFlowState,
  action: AuthFlowAction,
): AuthFlowState {
  switch (action.type) {
    case "GO":
      // Moving between screens always clears stale validation + spinner.
      return { ...state, step: action.step, loading: false, fieldErrors: {} };
    case "SET_EMAIL":
      return { ...state, email: action.email.trim().toLowerCase() };
    case "HOLD_PASSWORD":
      return { ...state, password: action.password };
    case "CLEAR_PASSWORD":
      return { ...state, password: null };
    case "LOADING":
      return { ...state, loading: action.loading };
    case "FIELD_ERRORS":
      return { ...state, fieldErrors: action.errors, loading: false };
    case "RESET":
      return { ...initialAuthFlowState, step: "login" };
    default:
      return state;
  }
}

export function useAuthFlow(initial: Partial<AuthFlowState> = {}) {
  return useReducer(authFlowReducer, { ...initialAuthFlowState, ...initial });
}
