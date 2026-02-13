import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";

interface OpenShift {
  id: string;
  branch_id: string | null;
  opened_by: string;
  opened_at: string;
  status: string;
  cash_expected: number;
}

export function useCurrentShift() {
  const [shift, setShift] = useState<OpenShift | null>(null);
  const [loading, setLoading] = useState(true);

  const fetch = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("shifts")
      .select("*")
      .eq("status", "open")
      .order("opened_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    setShift(data ? { ...data, cash_expected: Number(data.cash_expected) } : null);
    setLoading(false);
  }, []);

  useEffect(() => { fetch(); }, [fetch]);

  return { shift, loading, refetch: fetch };
}
