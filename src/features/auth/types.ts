export type LoginFormState = {
  status: "idle" | "error";
  message: string | null;
  fieldErrors: { email?: string; senha?: string };
  email: string;
};

export const initialLoginState: LoginFormState = {
  status: "idle",
  message: null,
  fieldErrors: {},
  email: "",
};
