import { useRef, useState } from "react";
import type { IconName } from "../../design-system/atoms/Icon/index.ts";
import type { Toast, ToastAction } from "./Toasts.tsx";

/** The messages on screen: three at most. */
export function useToasts() {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const next = useRef(0);
  return {
    toasts,
    say: (
      text: string,
      icon: IconName,
      undo?: () => void,
      action?: ToastAction,
    ) =>
      setToasts((all) => [
        ...all.slice(-2),
        { id: next.current++, text, icon, undo, action },
      ]),
    closeToast: (id: number) =>
      setToasts((all) => all.filter((toast) => toast.id !== id)),
  };
}
