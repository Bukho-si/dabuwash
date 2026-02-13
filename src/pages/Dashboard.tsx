import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DollarSign, Car, TrendingUp, Clock } from "lucide-react";

export default function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState({ todaySales: 0, todayCount: 0, todayRevenue: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const { data: sales } = await supabase
        .from("sales")
        .select("amount")
        .gte("created_at", today.toISOString());

      if (sales) {
        setStats({
          todayCount: sales.length,
          todayRevenue: sales.reduce((sum, s) => sum + Number(s.amount), 0),
          todaySales: sales.length,
        });
      }
      setLoading(false);
    };
    fetchStats();
  }, []);

  const statCards = [
    { title: "Today's Sales", value: stats.todayCount, icon: <Car className="h-5 w-5" />, color: "text-primary" },
    { title: "Today's Revenue", value: `₱${stats.todayRevenue.toLocaleString()}`, icon: <DollarSign className="h-5 w-5" />, color: "text-success" },
    { title: "Avg per Sale", value: stats.todayCount > 0 ? `₱${Math.round(stats.todayRevenue / stats.todayCount)}` : "₱0", icon: <TrendingUp className="h-5 w-5" />, color: "text-accent" },
  ];

  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Today's Dashboard</h1>
          <p className="text-muted-foreground text-sm">
            {new Date().toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
          </p>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <Card key={i} className="animate-pulse">
                <CardContent className="p-6"><div className="h-16 bg-muted rounded" /></CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {statCards.map((card) => (
              <Card key={card.title} className="animate-fade-in">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">{card.title}</CardTitle>
                  <span className={card.color}>{card.icon}</span>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-bold">{card.value}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppLayout>
  );
}
