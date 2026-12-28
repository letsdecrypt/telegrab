import { Notification } from "@animal-island/react";

type ToastInput =
  | string
  | { message?: string; description?: string; [key: string]: unknown };
type ToastOptions = { description?: string };

function open(
  kind: "success" | "error" | "info" | "warning",
  input: ToastInput,
  options?: ToastOptions,
) {
  if (typeof input === "string") {
    const description = options?.description;
    if (description) {
      Notification[kind]({ message: input, description });
    } else {
      Notification[kind](input);
    }
    return;
  }
  const { description, ...rest } = input;
  Notification[kind]({
    ...rest,
    message: rest.message ?? description ?? "",
    description: description ?? options?.description,
  });
}

export const toast = {
  success: (input: ToastInput, options?: ToastOptions) => open("success", input, options),
  error: (input: ToastInput, options?: ToastOptions) => open("error", input, options),
  info: (input: ToastInput, options?: ToastOptions) => open("info", input, options),
  warning: (input: ToastInput, options?: ToastOptions) => open("warning", input, options),
  dismiss: () => Notification.destroy(),
};
