import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useCurrentShift } from "@/hooks/useCurrentShift";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import { SunMedium, Clock, DollarSign, CheckCircle2 } from "lucide-react";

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

  // Close day state
  const [showCloseDay, setShowCloseDay] = useState(false);
  const [cashExpected, setCashExpected] = useState(0);
  const [cashCounted, setCashCounted] = useState("");
  const [closing, setClosing] = useState(false);
  const [loadingExpected, setLoadingExpected] = useState(false);

  const canOpenDay = role === "admin" || role === "manager";
  const canCloseDay = role === "admin" || role === "manager";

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

  const handleStartCloseDay = async () => {
    if (!openShift) return;
    setLoadingExpected(true);
    // Calculate cash_expected from paid cash sales in this shift
    const { data } = await supabase
      .from("sales")
      .select("total")
      .eq("shift_id", openShift.id)
      .eq("payment_method", "cash")
      .eq("status", "paid");

    const expected = (data || []).reduce((sum, s) => sum + Number(s.total), 0);
    setCashExpected(expected);
    setCashCounted("");
    setLoadingExpected(false);
    setShowCloseDay(true);
  };

  const handleCloseDay = async () => {
    if (!openShift || !user) return;
    const counted = Number(cashCounted) || 0;
    const variance = counted - cashExpected;

    setClosing(true);
    const { error } = await supabase
      .from("shifts")
      .update({
        status: "closed",
        closed_at: new Date().toISOString(),
        closed_by: user.id,
        cash_expected: cashExpected,
        cash_counted: counted,
        variance,
      })
      .eq("id", openShift.id);

    setClosing(false);
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Day closed!" });
      setShowCloseDay(false);
      refetch();
    }
  };

  const countedNum = Number(cashCounted) || 0;
  const variance = countedNum - cashExpected;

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
        ) : showCloseDay ? (
          /* Close Day screen */
          <Card className="animate-fade-in">
            <CardContent className="p-6 space-y-6">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-6 w-6 text-primary" />
                <h2 className="text-xl font-bold">Close Day</h2>
              </div>

              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Cash Expected</span>
                  <span className="text-2xl font-bold">₱{cashExpected.toLocaleString()}</span>
                </div>

                <Separator />

                <div className="space-y-2">
                  <Label htmlFor="cashCounted">Cash Counted</Label>
                  <Input
                    id="cashCounted"
                    type="number"
                    inputMode="decimal"
                    placeholder="0"
                    value={cashCounted}
                    onChange={(e) => setCashCounted(e.target.value)}
                    className="text-2xl font-bold h-14 text-right"
                  />
                </div>

                {cashCounted !== "" && (
                  <div className="flex justify-between items-center">
                    <span className="text-muted-foreground">Variance</span>
                    <span className={`text-2xl font-bold ${variance === 0 ? "text-primary" : variance > 0 ? "text-primary" : "text-destructive"}`}>
                      {variance >= 0 ? "+" : ""}₱{variance.toLocaleString()}
                    </span>
                  </div>
                )}
              </div>

              <div className="flex gap-3">
                <Button variant="outline" className="flex-1" onClick={() => setShowCloseDay(false)}>
                  Cancel
                </Button>
                <Button
                  className="flex-1"
                  disabled={closing || cashCounted === ""}
                  onClick={handleCloseDay}
                >
                  {closing ? "Closing..." : "Confirm Close Day"}
                </Button>
              </div>
            </CardContent>
          </Card>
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

              {canCloseDay && (
                <Button
                  onClick={handleStartCloseDay}
                  disabled={loadingExpected}
                  variant="destructive"
                  size="lg"
                  className="w-full touch-target text-lg font-bold"
                >
                  {loadingExpected ? "Calculating..." : "Close Day"}
                </Button>
              )}
            </CardContent>
          </Card>
        )}

        {/* Shift history */}
        {!showCloseDay && history.length > 0 && (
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
                    {shift.variance !== null && (
                      <p className={`text-xs ${shift.variance === 0 ? "text-muted-foreground" : shift.variance > 0 ? "text-primary" : "text-destructive"}`}>
                        Variance: {shift.variance >= 0 ? "+" : ""}₱{Number(shift.variance).toLocaleString()}
                      </p>
                    )}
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
