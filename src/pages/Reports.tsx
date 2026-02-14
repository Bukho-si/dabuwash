import { useEffect, useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { format, startOfDay, endOfDay, subDays } from "date-fns";
import { CalendarIcon, DollarSign, Car, Banknote, CreditCard } from "lucide-react";
import { cn } from "@/lib/utils";
import DailySalesChart from "@/components/DailySalesChart";

interface SaleRow {
  total: number;
  payment_method: string;
  created_at: string;
}

interface DayRow {
  date: string;
  revenue: number;
  count: number;
  cash: number;
  nonCash: number;
}

export default function Reports() {
  const [from, setFrom] = useState<Date>(subDays(new Date(), 6));
  const [to, setTo] = useState<Date>(new Date());
  const [sales, setSales] = useState<SaleRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    supabase
      .from("sales")
      .select("total, payment_method, created_at")
      .eq("status", "paid")
      .gte("created_at", startOfDay(from).toISOString())
      .lte("created_at", endOfDay(to).toISOString())
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        setSales((data as SaleRow[]) || []);
        setLoading(false);
      });
  }, [from, to]);

  const totals = useMemo(() => {
    const revenue = sales.reduce((s, r) => s + Number(r.total), 0);
    const cash = sales.filter((r) => r.payment_method === "cash").reduce((s, r) => s + Number(r.total), 0);
    return { revenue, count: sales.length, cash, nonCash: revenue - cash };
  }, [sales]);

  const dailyRows = useMemo(() => {
    const map = new Map<string, DayRow>();
    sales.forEach((s) => {
      const key = format(new Date(s.created_at), "yyyy-MM-dd");
      const row = map.get(key) || { date: key, revenue: 0, count: 0, cash: 0, nonCash: 0 };
      const t = Number(s.total);
      row.revenue += t;
      row.count += 1;
      if (s.payment_method === "cash") row.cash += t; else row.nonCash += t;
      map.set(key, row);
    });
    return Array.from(map.values()).sort((a, b) => b.date.localeCompare(a.date));
  }, [sales]);

  const statCards = [
    { title: "Total Revenue", value: `R${totals.revenue.toLocaleString()}`, icon: <DollarSign className="h-5 w-5" /> },
    { title: "Cars Washed", value: totals.count, icon: <Car className="h-5 w-5" /> },
    { title: "Cash Total", value: `R${totals.cash.toLocaleString()}`, icon: <Banknote className="h-5 w-5" /> },
    { title: "Non-Cash Total", value: `R${totals.nonCash.toLocaleString()}`, icon: <CreditCard className="h-5 w-5" /> },
  ];

  return (
    <AppLayout>
      <div className="space-y-6">
        <h1 className="text-2xl font-bold">Reports</h1>

        {/* Date range */}
        <div className="flex flex-wrap gap-2 items-center">
          <DatePicker label="From" date={from} onChange={setFrom} />
          <span className="text-muted-foreground">–</span>
          <DatePicker label="To" date={to} onChange={setTo} />
        </div>

        {/* Metric cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {statCards.map((c) => (
            <Card key={c.title} className={loading ? "animate-pulse" : "animate-fade-in"}>
              <CardHeader className="flex flex-row items-center justify-between pb-1 pt-4 px-4">
                <CardTitle className="text-xs font-medium text-muted-foreground">{c.title}</CardTitle>
                <span className="text-primary">{c.icon}</span>
              </CardHeader>
              <CardContent className="px-4 pb-4">
                <p className="text-2xl font-bold">{loading ? "—" : c.value}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Sales Chart */}
        {!loading && sales.length > 0 && (
          <DailySalesChart sales={sales} loading={loading} title="Daily Revenue" showByHour={false} />
        )}

        {/* Daily table */}
        {!loading && dailyRows.length > 0 && (
          <Card>
            <div className="overflow-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead className="text-right">Revenue</TableHead>
                    <TableHead className="text-right">Cars</TableHead>
                    <TableHead className="text-right">Cash</TableHead>
                    <TableHead className="text-right">Non-Cash</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {dailyRows.map((row) => (
                    <TableRow key={row.date}>
                      <TableCell className="whitespace-nowrap">{format(new Date(row.date), "MMM d, EEE")}</TableCell>
                      <TableCell className="text-right font-semibold">R{row.revenue.toLocaleString()}</TableCell>
                      <TableCell className="text-right">{row.count}</TableCell>
                      <TableCell className="text-right">R{row.cash.toLocaleString()}</TableCell>
                      <TableCell className="text-right">R{row.nonCash.toLocaleString()}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </Card>
        )}

        {!loading && dailyRows.length === 0 && (
          <p className="text-muted-foreground text-center py-12">No paid sales in this date range.</p>
        )}
      </div>
    </AppLayout>
  );
}

function DatePicker({ label, date, onChange }: { label: string; date: Date; onChange: (d: Date) => void }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" className={cn("w-[160px] justify-start text-left font-normal")}>
          <CalendarIcon className="mr-2 h-4 w-4" />
          {format(date, "MMM d, yyyy")}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          selected={date}
          onSelect={(d) => d && onChange(d)}
          initialFocus
          className={cn("p-3 pointer-events-auto")}
        />
      </PopoverContent>
    </Popover>
  );
}
