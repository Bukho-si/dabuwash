import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useCurrentShift } from "@/hooks/useCurrentShift";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { SunMedium, Clock, DollarSign } from "lucide-react";

interface ShiftRecord {
  id: string;
  opened_at: string;
  closed_at: string | null;
  status: string;
  cash_expected: number;
  cash_counted: number | null;
  variance: number | null;
}

export default function Shifts() {
  const { user, role } = useAuth();
  const { toast } = useToast();
  const { shift: openShift, loading: shiftLoading, refetch } = useCurrentShift();
  const [history, setHistory] = useState<ShiftRecord[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [opening, setOpening] = useState(false);

  const canOpenDay = role === "admin" || role === "manager";

  useEffect(() => {
    supabase
      .from("shifts")
      .select("*")
      .order("opened_at", { ascending: false })
      .limit(20)
      .then(({ data }) => {
        if (data) setHistory(data as unknown as ShiftRecord[]);
        setHistoryLoading(false);
      });
  }, [openShift]);

  const handleOpenDay = async () => {
    if (!user) return;
    setOpening(true);
    const { error } = await supabase.from("shifts").insert({
      opened_by: user.id,
      status: "open",
    });
    setOpening(false);
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Day opened!" });
      refetch();
    }
  };

  const loading = shiftLoading || historyLoading;

  return (
    <AppLayout>
      <div className="space-y-6">
        <h1 className="text-2xl font-bold">Shifts</h1>

        {loading ? (
          <Card className="animate-pulse"><CardContent className="p-6"><div className="h-32 bg-muted rounded" /></CardContent></Card>
        ) : !openShift ? (
          /* No open shift */
          <div className="flex flex-col items-center justify-center min-h-[40vh] animate-fade-in">
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-muted mb-4">
              <SunMedium className="h-10 w-10 text-muted-foreground" />
            </div>
            {canOpenDay ? (
              <>
                <h2 className="text-xl font-bold mb-2">No shift open today</h2>
                <p className="text-muted-foreground mb-6 text-center">Start the day by opening a new shift.</p>
                <Button
                  onClick={handleOpenDay}
                  disabled={opening}
                  size="lg"
                  className="touch-target text-lg font-bold px-12"
                >
                  {opening ? "Opening..." : "Open Day"}
                </Button>
              </>
            ) : (
              <>
                <h2 className="text-xl font-bold mb-2">Day not open yet</h2>
                <p className="text-muted-foreground text-center">Waiting for manager to open day.</p>
              </>
            )}
          </div>
        ) : (
          /* Open shift summary */
          <Card className="animate-fade-in border-primary/30">
            <CardContent className="p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Badge variant="default" className="text-sm">Open</Badge>
                  <span className="text-sm text-muted-foreground">Current Shift</span>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="flex items-center gap-3">
                  <Clock className="h-5 w-5 text-muted-foreground" />
                  <div>
                    <p className="text-xs text-muted-foreground">Opened</p>
                    <p className="font-semibold">{format(new Date(openShift.opened_at), "h:mm a")}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <DollarSign className="h-5 w-5 text-muted-foreground" />
                  <div>
                    <p className="text-xs text-muted-foreground">Cash Expected</p>
                    <p className="font-semibold">₱{openShift.cash_expected.toLocaleString()}</p>
                  </div>
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                Started {format(new Date(openShift.opened_at), "EEEE, MMM d, yyyy")}
              </p>
            </CardContent>
          </Card>
        )}

        {/* Shift history */}
        {history.length > 0 && (
          <div className="space-y-2">
            <h2 className="text-sm font-semibold uppercase text-muted-foreground tracking-wider">History</h2>
            {history.map((shift) => (
              <Card key={shift.id}>
                <CardContent className="flex items-center justify-between p-4">
                  <div>
                    <Badge variant={shift.status === "open" ? "default" : "secondary"} className="mb-1">{shift.status}</Badge>
                    <p className="text-sm text-muted-foreground">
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
