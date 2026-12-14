import { createClient } from "@supabase/supabase-js";
import { cache } from "react";
import type { Preview } from "../../features/research/card";

export const previews = cache(
  async (id?: string): Promise<Preview[] | null> => {
    const url = process.env.SUPABASE_URL,
      key = process.env.SUPABASE_PUBLISHABLE_KEY;
    if (!url || !key) return null;
    const client = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: {
        fetch: (url, init) => fetch(url, { ...init, cache: "no-store" }),
      },
    });
    const { data, error } = await client.rpc("list_research_previews", {
      p_id: id ?? null,
    });
    return error ? null : data;
  },
);
