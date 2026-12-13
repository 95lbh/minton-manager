"use client";

import { useEffect, useRef, useState } from "react";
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

/** 글 배너(이미지가 있으면 함께). 절반 이상 화면에 보였을 때 노출 1회로 센다(화면 진입당 1회). */
export function PromoBanner({ promo }: { promo: Promo }) {
  const ref = useRef<HTMLElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  // 이미지를 못 불러오면(통신 불량·차단기) 깨진 그림 대신 글 배너로 보여준다.
  const [imageFailed, setImageFailed] = useState(false);
  const showImage = Boolean(promo.image_url) && !imageFailed;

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

  useEffect(() => {
    // 화면이 준비되기 전에 이미 실패한 이미지는 onError가 오지 않으므로 한 번 확인한다.
    const img = imageRef.current;
    if (img?.complete && img.naturalWidth === 0) setImageFailed(true);
  }, []);

  return (
    <aside ref={ref} aria-label="광고" className="mt-8">
      <a
        href={promo.url}
        target="_blank"
        referrerPolicy={promo.image_url ? "unsafe-url" : undefined} // 제휴사 제공 태그와 동일하게
        rel="sponsored noopener"
        onClick={() => track(promo.id, "click")}
        className="block break-keep rounded-xl border border-dashed px-4 py-3 transition-colors hover:bg-muted/50"
      >
        {/* 광고 표시와 제휴 고지는 첫 부분에, 본문과 다른 색으로(공정위 심사지침·제휴사 요구) */}
        <span className="flex items-start gap-3">
          <span className="shrink-0 rounded border px-1.5 py-0.5 text-xs text-muted-foreground">
            광고
          </span>
          {promo.disclosure && (
            <span className="min-w-0 flex-1 text-sm font-medium text-primary">
              {promo.disclosure}
            </span>
          )}
        </span>
        <span className="mt-2 flex items-center gap-3">
          {showImage && (
            // 제휴사 이미지는 변형할 수 없어 최적화(next/image) 없이 원본을 제공된 크기로 쓴다.
            // 내용은 옆의 글로 읽히므로 alt는 비운다.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              ref={imageRef}
              src={promo.image_url!}
              alt=""
              width={promo.image_width!}
              height={promo.image_height!}
              style={{ width: promo.image_width!, height: promo.image_height! }}
              loading="lazy"
              decoding="async"
              onError={() => setImageFailed(true)}
              className="max-w-none shrink-0"
            />
          )}
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-medium">{promo.title}</span>
            {promo.body && (
              <span className="block text-sm text-muted-foreground">{promo.body}</span>
            )}
          </span>
          <ExternalLink className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        </span>
        <span className="sr-only">(새 창)</span>
      </a>
    </aside>
  );
}
