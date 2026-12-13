"use client";

import { useEffect } from "react";

const INTERVAL_MS = 2 * 60 * 1000;
/** 앱을 자주 오가도 신호가 몰리지 않게 하는 최소 간격. */
const MIN_GAP_MS = 60 * 1000;

/**
 * 화면이 보이는 동안 2분마다 접속 신호를 보낸다(서비스 관리자 페이지의 "이용 중" 집계용).
 * 부가 기능이므로 실패해도 사용자에게 알리지 않는다.
 */
export function PresenceHeartbeat({ clubId }: { clubId: string }) {
  useEffect(() => {
    let lastSent = 0;
    const send = () => {
      if (document.visibilityState !== "visible" || !navigator.onLine) return;
      const now = Date.now();
      if (now - lastSent < MIN_GAP_MS) return;
      lastSent = now;
      void fetch("/api/presence", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ clubId }),
      }).catch(() => {});
    };

    send();
    const timer = setInterval(send, INTERVAL_MS);
    document.addEventListener("visibilitychange", send);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", send);
    };
  }, [clubId]);

  return null;
}
