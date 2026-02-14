import { useMemo } from "react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart3 } from "lucide-react";

interface SaleRow {
  total: number;
  created_at: string;
}

interface Props {
  sales: SaleRow[];
  loading?: boolean;
  title?: string;
  showByHour?: boolean;
}

export default function DailySalesChart({ sales, loading, title = "Today's Sales", showByHour = true }: Props) {
  const chartData = useMemo(() => {
    if (showByHour) {
      // Group by hour
      const hours: Record<number, number> = {};
      for (let h = 6; h <= 20; h++) hours[h] = 0;
      sales.forEach(s => {
        const hour = new Date(s.created_at).getHours();
        hours[hour] = (hours[hour] || 0) + Number(s.total);
      });
      return Object.entries(hours).map(([h, revenue]) => ({
        label: `${Number(h).toString().padStart(2, "0")}:00`,
        revenue,
      }));
    } else {
      // Group by date
      const days: Record<string, number> = {};
      sales.forEach(s => {
        const day = new Date(s.created_at).toISOString().split("T")[0];
        days[day] = (days[day] || 0) + Number(s.total);
      });
      return Object.entries(days)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, revenue]) => ({
          label: new Date(date).toLocaleDateString("en-ZA", { month: "short", day: "numeric" }),
          revenue,
        }));
    }
  }, [sales, showByHour]);

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base">
          <BarChart3 className="h-4 w-4 text-primary" />
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="h-[200px] flex items-center justify-center text-muted-foreground">Loading chart...</div>
        ) : (
          <div className="h-[200px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border/50" />
                <XAxis dataKey="label" tick={{ fontSize: 10 }} className="fill-muted-foreground" />
                <YAxis tick={{ fontSize: 10 }} className="fill-muted-foreground" tickFormatter={v => `R${v}`} />
                <Tooltip
                  formatter={(value: number) => [`R${value.toLocaleString()}`, "Revenue"]}
                  contentStyle={{
                    backgroundColor: "hsl(var(--card))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "8px",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="revenue" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
