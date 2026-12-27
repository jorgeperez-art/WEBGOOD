"use client";

import { useSearchParams } from "next/navigation";
import { PurchaseTracker } from "./PurchaseTracker";

export function SuccessSession() {
  const params = useSearchParams();
  return <PurchaseTracker sessionId={params.get("session_id")} />;
}
