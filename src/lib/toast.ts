"use client";

import toast from "react-hot-toast";

/** Shows a success toast notification. */
export function success(message: string, description?: string) {
  toast.success(description ? `${message}: ${description}` : message, {
    duration: 4000,
    position: "top-right",
  });
}

/** Shows an error toast notification. */
export function error(message: string, description?: string) {
  toast.error(description ? `${message}: ${description}` : message, {
    duration: 5000,
    position: "top-right",
  });
}
