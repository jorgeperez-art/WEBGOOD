"use client";

import { useSyncExternalStore } from "react";

/**
 * Consentimiento de cookies de marketing (Meta Pixel). La elección se guarda en localStorage
 * (es técnica: solo recuerda la decisión). Sin elección = no se activa nada.
 */
const KEY = "gv_cookies_marketing_v1";
const EVENT = "gv-consent-change";

export type Consent = "granted" | "denied" | "undecided";

function read(): Consent {
  try {
    const v = window.localStorage.getItem(KEY);
    return v === "granted" || v === "denied" ? v : "undecided";
  } catch {
    return "undecided";
  }
}

export function setConsent(value: "granted" | "denied" | "undecided") {
  try {
    if (value === "undecided") window.localStorage.removeItem(KEY);
    else window.localStorage.setItem(KEY, value);
  } catch {
    /* navegador sin almacenamiento: la elección vale solo para esta visita */
  }
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(listener: () => void) {
  window.addEventListener(EVENT, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(EVENT, listener);
    window.removeEventListener("storage", listener);
  };
}

/** "pending" en el servidor y en la primera pintura, para no enseñar el aviso antes de saber la elección. */
export function useConsent(): Consent | "pending" {
  return useSyncExternalStore(subscribe, read, () => "pending");
}
