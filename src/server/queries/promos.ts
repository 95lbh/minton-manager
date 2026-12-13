import { createClient } from "@/lib/supabase/server";

export interface Promo {
  id: string;
  title: string;
  body: string | null;
  url: string;
  disclosure: string | null;
}

/** 대시보드에 걸 배너. 부가 기능이라 조회에 실패해도 화면을 막지 않고 숨긴다. */
export async function getActivePromo(): Promise<Promo | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("promos")
    .select("id, title, body, url, disclosure")
    .eq("is_active", true)
    .maybeSingle();
  if (error) console.error("[promo]", error.message);
  return data;
}
