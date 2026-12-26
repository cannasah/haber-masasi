"use client";

import { useEffect } from "react";

// Açılır menüler dışarı tıklama ve Escape ile kapanır; Escape odağı tetikleyiciye döndürür.
export default function useDismissible(ref, open, close) {
  useEffect(() => {
    if (!open) return;
    const onPointer = (event) => {
      if (!ref.current?.contains(event.target)) close();
    };
    const onKey = (event) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      close();
      ref.current?.querySelector("button, summary")?.focus();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [ref, open, close]);
}
