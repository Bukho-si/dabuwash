import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent } from "@/components/ui/card";
import { format } from "date-fns";

interface Shift {
  id: string;
  user_id: string;
  started_at: string;
  ended_at: string | null;
  total_sales: number;
  profiles: { full_name: string } | null;
}

export default function Shifts() {
  const [shifts, setShifts] = useState<Shift[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase
      .from("shifts")
      .select("*")
      .order("started_at", { ascending: false })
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
                    <p className="font-semibold">{shift.profiles?.full_name || "Staff"}</p>
                    <p className="text-sm text-muted-foreground">
                      {format(new Date(shift.started_at), "MMM d, h:mm a")}
                      {shift.ended_at && ` – ${format(new Date(shift.ended_at), "h:mm a")}`}
                    </p>
                  </div>
                  <p className="text-lg font-bold text-primary">₱{Number(shift.total_sales).toLocaleString()}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
