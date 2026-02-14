import { useEffect, useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useNavigate } from "react-router-dom";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { format, startOfDay } from "date-fns";

interface Sale {
  id: string;
  total: number;
  subtotal: number;
  discount: number;
  plate: string | null;
  payment_method: string;
  status: string;
  created_at: string;
  services: { name: string } | null;
  vehicle_types: { name: string } | null;
}

export default function Sales() {
  const navigate = useNavigate();
  const [sales, setSales] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterPayment, setFilterPayment] = useState("all");
  const [filterService, setFilterService] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");

  useEffect(() => {
    const today = startOfDay(new Date());
    supabase
      .from("sales")
      .select("id, total, subtotal, discount, plate, payment_method, status, created_at, services(name), vehicle_types(name)")
      .gte("created_at", today.toISOString())
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        if (data) setSales(data as unknown as Sale[]);
        setLoading(false);
      });
  }, []);

  const services = useMemo(() => {
    const set = new Set(sales.map((s) => s.services?.name).filter(Boolean) as string[]);
    return Array.from(set);
  }, [sales]);

  const filtered = useMemo(() => {
    return sales.filter((s) => {
      if (filterPayment !== "all" && s.payment_method !== filterPayment) return false;
      if (filterService !== "all" && s.services?.name !== filterService) return false;
      if (filterStatus !== "all" && s.status !== filterStatus) return false;
      return true;
    });
  }, [sales, filterPayment, filterService, filterStatus]);

  const paymentColor = (m: string) => {
    switch (m) {
      case "cash": return "default";
      case "card": return "secondary";
      default: return "outline";
    }
  };

  const statusColor = (s: string) => {
    switch (s) {
      case "paid": return "default";
      case "voided": return "destructive";
      default: return "secondary";
    }
  };

  return (
    <AppLayout>
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">Sales Today</h1>

        {/* Filters */}
        <div className="flex flex-wrap gap-2">
          <Select value={filterPayment} onValueChange={setFilterPayment}>
            <SelectTrigger className="w-[140px]"><SelectValue placeholder="Payment" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Payments</SelectItem>
              <SelectItem value="cash">Cash</SelectItem>
              <SelectItem value="card">Card</SelectItem>
              <SelectItem value="eft">EFT</SelectItem>
              <SelectItem value="mobile">Mobile</SelectItem>
            </SelectContent>
          </Select>

          <Select value={filterService} onValueChange={setFilterService}>
            <SelectTrigger className="w-[160px]"><SelectValue placeholder="Service" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Services</SelectItem>
              {services.map((s) => (
                <SelectItem key={s} value={s}>{s}</SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={filterStatus} onValueChange={setFilterStatus}>
            <SelectTrigger className="w-[140px]"><SelectValue placeholder="Status" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="paid">Paid</SelectItem>
              <SelectItem value="voided">Voided</SelectItem>
              <SelectItem value="refunded">Refunded</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Table */}
        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <Card key={i} className="animate-pulse"><CardContent className="p-4"><div className="h-10 bg-muted rounded" /></CardContent></Card>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <p className="text-muted-foreground text-center py-12">No sales found.</p>
        ) : (
          <Card>
            <div className="overflow-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Time</TableHead>
                    <TableHead>Vehicle</TableHead>
                    <TableHead>Service</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead>Payment</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((sale) => (
                    <TableRow
                      key={sale.id}
                      className="cursor-pointer"
                      onClick={() => navigate(`/sales/${sale.id}`)}
                    >
                      <TableCell className="whitespace-nowrap text-sm">
                        {format(new Date(sale.created_at), "h:mm a")}
                      </TableCell>
                      <TableCell>{sale.vehicle_types?.name || "—"}</TableCell>
                      <TableCell>{sale.services?.name || "—"}</TableCell>
                      <TableCell className="text-right font-semibold">
                        ₱{Number(sale.total).toLocaleString()}
                      </TableCell>
                      <TableCell>
                        <Badge variant={paymentColor(sale.payment_method) as any} className="capitalize">
                          {sale.payment_method}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={statusColor(sale.status) as any} className="capitalize">
                          {sale.status}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </Card>
        )}
      </div>
    </AppLayout>
  );
}
