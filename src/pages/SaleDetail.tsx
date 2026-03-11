import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ArrowLeft, Download } from "lucide-react";
import { format } from "date-fns";
import { generateInvoicePdf } from "@/lib/generateInvoicePdf";
import { useToast } from "@/hooks/use-toast";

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

const statusColor = (s: string) => {
  switch (s) {
    case "paid": return "default";
    case "voided": return "destructive";
    default: return "secondary";
  }
};

export default function SaleDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { role } = useAuth();
  const { toast } = useToast();
  const isManagerOrAdmin = role === "admin" || role === "manager";

  const [sale, setSale] = useState<Sale | null>(null);
  const [saleExtras, setSaleExtras] = useState<SaleExtra[]>([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    if (!id) return;
    Promise.all([
      supabase
        .from("sales")
        .select("id, total, subtotal, discount, plate, payment_method, status, created_at, services(name), vehicle_types(name)")
        .eq("id", id)
        .single(),
      supabase
        .from("sale_extras")
        .select("id, qty, extras(name, price)")
        .eq("sale_id", id),
    ]).then(([saleRes, extrasRes]) => {
      if (saleRes.data) setSale(saleRes.data as unknown as Sale);
      if (extrasRes.data) setSaleExtras(extrasRes.data as unknown as SaleExtra[]);
      setLoading(false);
    });
  }, [id]);

  const updateSaleStatus = async (status: string) => {
    if (!sale) return;
    setUpdating(true);
    const { error } = await supabase.from("sales").update({ status }).eq("id", sale.id);
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      setSale((prev) => prev ? { ...prev, status } : null);
    }
    setUpdating(false);
  };

  if (loading) {
    return (
      <AppLayout>
        <div className="flex min-h-[60vh] items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        </div>
      </AppLayout>
    );
  }

  if (!sale) {
    return (
      <AppLayout>
        <div className="space-y-4">
          <Button variant="ghost" onClick={() => navigate("/sales")} className="gap-2">
            <ArrowLeft className="h-4 w-4" /> Back to Sales
          </Button>
          <p className="text-muted-foreground text-center py-12">Sale not found.</p>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="max-w-md mx-auto space-y-4 animate-fade-in">
        <Button variant="ghost" onClick={() => navigate("/sales")} className="gap-2">
          <ArrowLeft className="h-4 w-4" /> Back to Sales
        </Button>

        <h1 className="text-2xl font-bold">Sale Details</h1>

        <Card>
          <CardContent className="p-5 space-y-4">
            <div className="grid grid-cols-2 gap-2 text-sm">
              <span className="text-muted-foreground">Time</span>
              <span className="text-right">{format(new Date(sale.created_at), "MMM d, h:mm a")}</span>
              <span className="text-muted-foreground">Service</span>
              <span className="text-right">{sale.services?.name || "—"}</span>
              <span className="text-muted-foreground">Vehicle</span>
              <span className="text-right">{sale.vehicle_types?.name || "—"}</span>
              {sale.plate && (
                <>
                  <span className="text-muted-foreground">Plate</span>
                  <span className="text-right">{sale.plate}</span>
                </>
              )}
              <span className="text-muted-foreground">Payment</span>
              <span className="text-right capitalize">{sale.payment_method}</span>
              <span className="text-muted-foreground">Status</span>
              <span className="text-right">
                <Badge variant={statusColor(sale.status) as any} className="capitalize">
                  {sale.status}
                </Badge>
              </span>
            </div>

            <Separator />

            {saleExtras.length > 0 ? (
              <div className="space-y-1">
                <p className="text-sm font-medium">Extras</p>
                {saleExtras.map((e) => (
                  <div key={e.id} className="flex justify-between text-sm">
                    <span>{e.extras?.name} × {e.qty}</span>
                    <span>R{((e.extras?.price || 0) * e.qty).toLocaleString()}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No extras</p>
            )}

            <Separator />

            <div className="space-y-1 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Subtotal</span>
                <span>R{Number(sale.subtotal).toLocaleString()}</span>
              </div>
              {sale.discount > 0 && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Discount</span>
                  <span className="text-destructive">-R{Number(sale.discount).toLocaleString()}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-base pt-1">
                <span>Total</span>
                <span className="text-primary">R{Number(sale.total).toLocaleString()}</span>
              </div>
            </div>

            <Button
              variant="outline"
              className="w-full gap-2"
              onClick={() => {
                const extrasTotal = saleExtras.reduce((s, e) => s + (e.extras?.price || 0) * e.qty, 0);
                generateInvoicePdf({
                  saleId: sale.id,
                  vehicleType: sale.vehicle_types?.name || "—",
                  service: sale.services?.name || "—",
                  basePrice: Number(sale.subtotal) - extrasTotal,
                  extras: saleExtras.map(e => ({ name: e.extras?.name || "", price: e.extras?.price || 0, qty: e.qty })),
                  subtotal: Number(sale.subtotal),
                  discount: Number(sale.discount),
                  total: Number(sale.total),
                  paymentMethod: sale.payment_method,
                  plate: sale.plate || "",
                  timestamp: new Date(sale.created_at),
                });
              }}
            >
              <Download className="h-4 w-4" /> Download Invoice
            </Button>

            {isManagerOrAdmin && sale.status === "paid" && (
              <>
                <Separator />
                <div className="flex gap-2">
                  <Button
                    variant="destructive"
                    className="flex-1"
                    disabled={updating}
                    onClick={() => updateSaleStatus("voided")}
                  >
                    Void Sale
                  </Button>
                  <Button
                    variant="outline"
                    className="flex-1"
                    disabled={updating}
                    onClick={() => updateSaleStatus("refunded")}
                  >
                    Refund Sale
                  </Button>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
