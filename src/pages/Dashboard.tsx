import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import {
  DollarSign,
  Car,
  TrendingUp,
  CreditCard,
  Banknote,
  PlusCircle,
  Receipt,
  Clock,
  Settings,
} from "lucide-react";

interface Stats {
  revenue: number;
  count: number;
  cashTotal: number;
  nonCashTotal: number;
}

export default function Dashboard() {
  const { role } = useAuth();
  const navigate = useNavigate();
  const [stats, setStats] = useState<Stats>({ revenue: 0, count: 0, cashTotal: 0, nonCashTotal: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const { data: sales } = await supabase
        .from("sales")
        .select("total, payment_method")
        .eq("status", "paid")
        .gte("created_at", today.toISOString());

      if (sales) {
        const revenue = sales.reduce((sum, s) => sum + Number(s.total), 0);
        const cashTotal = sales
          .filter(s => s.payment_method === "cash")
          .reduce((sum, s) => sum + Number(s.total), 0);
        setStats({
          revenue,
          count: sales.length,
          cashTotal,
          nonCashTotal: revenue - cashTotal,
        });
      }
      setLoading(false);
    };
    fetchStats();
  }, []);

  const avg = stats.count > 0 ? Math.round(stats.revenue / stats.count) : 0;

  const statCards = [
    { title: "Total Revenue", value: `R${stats.revenue.toLocaleString()}`, icon: <DollarSign className="h-5 w-5" />, color: "text-success" },
    { title: "Cars Washed", value: stats.count, icon: <Car className="h-5 w-5" />, color: "text-primary" },
    { title: "Cash Total", value: `R${stats.cashTotal.toLocaleString()}`, icon: <Banknote className="h-5 w-5" />, color: "text-primary" },
    { title: "Non-Cash Total", value: `R${stats.nonCashTotal.toLocaleString()}`, icon: <CreditCard className="h-5 w-5" />, color: "text-accent" },
    { title: "Avg Ticket", value: `R${avg.toLocaleString()}`, icon: <TrendingUp className="h-5 w-5" />, color: "text-warning" },
  ];

  const isManagerOrAdmin = role === "admin" || role === "manager";

  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Today's Dashboard</h1>
          <p className="text-muted-foreground text-sm">
            {new Date().toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
          </p>
        </div>

        {/* Stat cards */}
        {loading ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {[1, 2, 3, 4, 5].map(i => (
              <Card key={i} className="animate-pulse"><CardContent className="p-4"><div className="h-14 bg-muted rounded" /></CardContent></Card>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {statCards.map((card) => (
              <Card key={card.title} className="animate-fade-in">
                <CardHeader className="flex flex-row items-center justify-between pb-1 pt-4 px-4">
                  <CardTitle className="text-xs font-medium text-muted-foreground">{card.title}</CardTitle>
                  <span className={card.color}>{card.icon}</span>
                </CardHeader>
                <CardContent className="px-4 pb-4">
                  <p className="text-2xl font-bold">{card.value}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Quick action buttons */}
        <div className="space-y-2">
          <h2 className="text-sm font-semibold uppercase text-muted-foreground tracking-wider">Quick Actions</h2>
          <div className="grid grid-cols-2 gap-3">
            <Button
              onClick={() => navigate("/new-sale")}
              size="lg"
              className="touch-target h-16 text-base font-bold gap-3"
            >
              <PlusCircle className="h-5 w-5" />
              New Sale
            </Button>
            <Button
              onClick={() => navigate("/sales")}
              variant="outline"
              size="lg"
              className="touch-target h-16 text-base font-bold gap-3"
            >
              <Receipt className="h-5 w-5" />
              Sales
            </Button>
            {isManagerOrAdmin && (
              <Button
                onClick={() => navigate("/shifts")}
                variant="outline"
                size="lg"
                className="touch-target h-16 text-base font-bold gap-3"
              >
                <Clock className="h-5 w-5" />
                Shifts
              </Button>
            )}
            {role === "admin" && (
              <Button
                onClick={() => navigate("/pricing")}
                variant="outline"
                size="lg"
                className="touch-target h-16 text-base font-bold gap-3"
              >
                <Settings className="h-5 w-5" />
                Pricing
              </Button>
            )}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
