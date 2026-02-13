import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent } from "@/components/ui/card";
import { format } from "date-fns";

interface Sale {
  id: string;
  total: number;
  plate: string | null;
  payment_method: string;
  created_at: string;
  services: { name: string } | null;
  vehicle_types: { name: string } | null;
}

export default function Sales() {
  const [sales, setSales] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase
      .from("sales")
      .select("*, services(name), vehicle_types(name)")
      .order("created_at", { ascending: false })
      .limit(50)
      .then(({ data }) => {
        if (data) setSales(data as unknown as Sale[]);
        setLoading(false);
      });
  }, []);

  return (
    <AppLayout>
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">Sales</h1>
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <Card key={i} className="animate-pulse"><CardContent className="p-4"><div className="h-12 bg-muted rounded" /></CardContent></Card>
            ))}
          </div>
        ) : sales.length === 0 ? (
          <p className="text-muted-foreground text-center py-12">No sales recorded yet.</p>
        ) : (
          <div className="space-y-2">
            {sales.map((sale) => (
              <Card key={sale.id} className="animate-fade-in">
                <CardContent className="flex items-center justify-between p-4">
                  <div>
                    <p className="font-semibold">{sale.services?.name || "Service"}</p>
                    <p className="text-sm text-muted-foreground">
                      {sale.vehicle_types?.name} · {sale.payment_method}
                      {sale.plate && ` · ${sale.plate}`}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {format(new Date(sale.created_at), "MMM d, h:mm a")}
                    </p>
                  </div>
                  <p className="text-xl font-bold text-primary">₱{Number(sale.total).toLocaleString()}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
