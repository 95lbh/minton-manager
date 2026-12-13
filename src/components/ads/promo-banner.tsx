"use client";

import { useEffect, useRef } from "react";
import { ExternalLink } from "lucide-react";
import type { Promo } from "@/server/queries/promos";

function track(promoId: string, kind: "view" | "click") {
  void fetch("/api/promo", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ promoId, kind }),
    keepalive: true, // 링크로 이동하면서 요청이 끊기지 않게
  }).catch(() => {});
}

/** 작은 텍스트 배너. 절반 이상 화면에 보였을 때 노출 1회로 센다(화면 진입당 1회). */
export function PromoBanner({ promo }: { promo: Promo }) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        track(promo.id, "view");
      },
      { threshold: 0.5 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [promo.id]);

  return (
    <aside ref={ref} aria-label="광고" className="mt-8">
      <a
        href={promo.url}
        target="_blank"
        rel="sponsored noopener"
        onClick={() => track(promo.id, "click")}
        className="flex items-center gap-3 rounded-xl border border-dashed px-4 py-3 transition-colors hover:bg-muted/50"
      >
        <span className="shrink-0 rounded border px-1.5 py-0.5 text-xs text-muted-foreground">
          광고
        </span>
        <span className="min-w-0 flex-1">
          {/* 제휴 고지는 첫 부분에, 본문과 다른 색으로(공정위 심사지침·제휴사 요구) */}
          {promo.disclosure && (
            <span className="mb-1 block text-sm font-medium text-primary">
              {promo.disclosure}
            </span>
          )}
          <span className="block text-sm font-medium">{promo.title}</span>
          {promo.body && (
            <span className="block text-sm text-muted-foreground">{promo.body}</span>
          )}
        </span>
        <ExternalLink className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        <span className="sr-only">(새 창)</span>
      </a>
    </aside>
  );
}
