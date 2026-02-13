import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";

interface Shift {
  id: string;
  opened_at: string;
  closed_at: string | null;
  status: string;
  cash_expected: number;
  cash_counted: number | null;
  variance: number | null;
}

export default function Shifts() {
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase
      .from("shifts")
      .select("*")
      .order("opened_at", { ascending: false })
      .limit(50)
      .then(({ data }) => {
        if (data) setShifts(data as unknown as Shift[]);
        setLoading(false);
      });
  }, []);

  return (
    <AppLayout>
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">Shifts</h1>
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map(i => <Card key={i} className="animate-pulse"><CardContent className="p-4"><div className="h-12 bg-muted rounded" /></CardContent></Card>)}
          </div>
        ) : shifts.length === 0 ? (
          <p className="text-muted-foreground text-center py-12">No shifts recorded.</p>
        ) : (
          <div className="space-y-2">
            {shifts.map((shift) => (
              <Card key={shift.id}>
                <CardContent className="flex items-center justify-between p-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge variant={shift.status === "open" ? "default" : "secondary"}>{shift.status}</Badge>
                    </div>
                    <p className="text-sm text-muted-foreground mt-1">
                      {format(new Date(shift.opened_at), "MMM d, h:mm a")}
                      {shift.closed_at && ` – ${format(new Date(shift.closed_at), "h:mm a")}`}
                    </p>
                  </div>
                  <p className="text-lg font-bold text-primary">₱{Number(shift.cash_expected).toLocaleString()}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
