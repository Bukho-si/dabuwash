import { useEffect, useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { format, startOfDay } from "date-fns";

interface SaleExtra {
  id: string;
  qty: number;
  extras: { name: string; price: number } | null;
}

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
  const { role } = useAuth();
  const isManagerOrAdmin = role === "admin" || role === "manager";
  const [sales, setSales] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterPayment, setFilterPayment] = useState("all");
  const [filterService, setFilterService] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [selectedSale, setSelectedSale] = useState<Sale | null>(null);
  const [saleExtras, setSaleExtras] = useState<SaleExtra[]>([]);
  const [loadingExtras, setLoadingExtras] = useState(false);
  const [updating, setUpdating] = useState(false);

  const updateSaleStatus = async (saleId: string, status: string) => {
    setUpdating(true);
    const { error } = await supabase
      .from("sales")
      .update({ status })
      .eq("id", saleId);
    if (!error) {
      setSales((prev) => prev.map((s) => s.id === saleId ? { ...s, status } : s));
      setSelectedSale((prev) => prev ? { ...prev, status } : null);
    }
    setUpdating(false);
  };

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

  const openDetails = async (sale: Sale) => {
    setSelectedSale(sale);
    setLoadingExtras(true);
    const { data } = await supabase
      .from("sale_extras")
      .select("id, qty, extras(name, price)")
      .eq("sale_id", sale.id);
    setSaleExtras((data as unknown as SaleExtra[]) || []);
    setLoadingExtras(false);
  };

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
                      onClick={() => openDetails(sale)}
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

      {/* Sale Details Dialog */}
      <Dialog open={!!selectedSale} onOpenChange={(open) => !open && setSelectedSale(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Sale Details</DialogTitle>
          </DialogHeader>
          {selectedSale && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-2 text-sm">
                <span className="text-muted-foreground">Time</span>
                <span className="text-right">{format(new Date(selectedSale.created_at), "MMM d, h:mm a")}</span>
                <span className="text-muted-foreground">Service</span>
                <span className="text-right">{selectedSale.services?.name || "—"}</span>
                <span className="text-muted-foreground">Vehicle</span>
                <span className="text-right">{selectedSale.vehicle_types?.name || "—"}</span>
                {selectedSale.plate && (
                  <>
                    <span className="text-muted-foreground">Plate</span>
                    <span className="text-right">{selectedSale.plate}</span>
                  </>
                )}
                <span className="text-muted-foreground">Payment</span>
                <span className="text-right capitalize">{selectedSale.payment_method}</span>
                <span className="text-muted-foreground">Status</span>
                <span className="text-right">
                  <Badge variant={statusColor(selectedSale.status) as any} className="capitalize">
                    {selectedSale.status}
                  </Badge>
                </span>
              </div>

              <Separator />

              {/* Extras */}
              {loadingExtras ? (
                <div className="h-8 bg-muted rounded animate-pulse" />
              ) : saleExtras.length > 0 ? (
                <div className="space-y-1">
                  <p className="text-sm font-medium">Extras</p>
                  {saleExtras.map((e) => (
                    <div key={e.id} className="flex justify-between text-sm">
                      <span>{e.extras?.name} × {e.qty}</span>
                      <span>₱{((e.extras?.price || 0) * e.qty).toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No extras</p>
              )}

              <Separator />

              {/* Totals */}
              <div className="space-y-1 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Subtotal</span>
                  <span>₱{Number(selectedSale.subtotal).toLocaleString()}</span>
                </div>
                {selectedSale.discount > 0 && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Discount</span>
                    <span className="text-destructive">-₱{Number(selectedSale.discount).toLocaleString()}</span>
                  </div>
                )}
                <div className="flex justify-between font-bold text-base pt-1">
                  <span>Total</span>
                  <span className="text-primary">₱{Number(selectedSale.total).toLocaleString()}</span>
                </div>
              </div>

              {/* Void / Refund — manager & admin only */}
              {isManagerOrAdmin && selectedSale.status === "paid" && (
                <>
                  <Separator />
                  <div className="flex gap-2">
                    <Button
                      variant="destructive"
                      className="flex-1"
                      disabled={updating}
                      onClick={() => updateSaleStatus(selectedSale.id, "voided")}
                    >
                      Void Sale
                    </Button>
                    <Button
                      variant="outline"
                      className="flex-1"
                      disabled={updating}
                      onClick={() => updateSaleStatus(selectedSale.id, "refunded")}
                    >
                      Refund Sale
                    </Button>
                  </div>
                </>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </AppLayout>
  );
}
