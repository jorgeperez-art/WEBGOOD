"use client";

import { useSyncExternalStore } from "react";

/**
 * Consentimiento de cookies de marketing (Meta Pixel). La elección se guarda en localStorage
 * (es técnica: solo recuerda la decisión). Sin elección = no se activa nada.
 */
export const CONSENT_STORAGE_KEY = "gv_cookies_marketing_v1";
const EVENT = "gv-consent-change";

export type Consent = "granted" | "denied" | "undecided";

export function parseConsent(value: string | null | undefined): Consent {
  return value === "granted" || value === "denied" ? value : "undecided";
}

/** El píxel y los eventos de Meta solo pueden dispararse con consentimiento explícito. */
export function marketingAllowed(consent: Consent | "pending" | null | undefined): boolean {
  return consent === "granted";
}

function read(): Consent {
  try {
    return parseConsent(window.localStorage.getItem(CONSENT_STORAGE_KEY));
  } catch {
    return "undecided";
  }
}

/** Lectura puntual (fuera de React). En el servidor siempre "undecided". */
export function getConsent(): Consent {
  if (typeof window === "undefined") return "undecided";
  return read();
}

export function setConsent(value: "granted" | "denied" | "undecided") {
  try {
    if (value === "undecided") window.localStorage.removeItem(CONSENT_STORAGE_KEY);
    else window.localStorage.setItem(CONSENT_STORAGE_KEY, value);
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
