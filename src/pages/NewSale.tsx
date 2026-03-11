import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useCurrentShift } from "@/hooks/useCurrentShift";
import AppLayout from "@/components/AppLayout";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Check, Clock, Plus, Minus, ReceiptText, Download } from "lucide-react";
import { generateInvoicePdf } from "@/lib/generateInvoicePdf";
import { cn } from "@/lib/utils";
import { useNavigate } from "react-router-dom";
import { format } from "date-fns";

const paymentMethods = ["Cash", "Card", "EFT", "Mobile"];

interface VehicleType { id: string; name: string; }
interface Service { id: string; name: string; }
interface ServicePrice { id: string; service_id: string; vehicle_type_id: string; price: number; }
interface Extra { id: string; name: string; price: number; }

interface ReceiptData {
  vehicleType: string;
  service: string;
  basePrice: number;
  extras: { name: string; price: number; qty: number }[];
  extrasTotal: number;
  subtotal: number;
  discount: number;
  total: number;
  paymentMethod: string;
  plate: string;
  timestamp: Date;
}

export default function NewSale() {
  const { user, role } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const { shift: openShift, loading: shiftLoading } = useCurrentShift();

  const [vehicleTypes, setVehicleTypes] = useState<VehicleType[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [servicePrices, setServicePrices] = useState<ServicePrice[]>([]);
  const [extras, setExtras] = useState<Extra[]>([]);

  const [selectedVehicleTypeId, setSelectedVehicleTypeId] = useState("");
  const [selectedServiceId, setSelectedServiceId] = useState("");
  const [extraQtys, setExtraQtys] = useState<Record<string, number>>({});
  const [plate, setPlate] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const [discount, setDiscount] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);

  const canDiscount = role === "admin" || role === "manager";

  useEffect(() => {
    Promise.all([
      supabase.from("vehicle_types").select("*").eq("active", true).order("name"),
      supabase.from("services").select("*").eq("active", true).order("name"),
      supabase.from("service_prices").select("*"),
      supabase.from("extras").select("*").eq("active", true).order("name"),
    ]).then(([vt, sv, sp, ex]) => {
      if (vt.data) setVehicleTypes(vt.data);
      if (sv.data) setServices(sv.data);
      if (sp.data) setServicePrices(sp.data.map(s => ({ ...s, price: Number(s.price) })));
      if (ex.data) setExtras(ex.data.map(e => ({ ...e, price: Number(e.price) })));
    });
  }, []);

  // Pricing logic
  const basePrice = (() => {
    if (!selectedServiceId || !selectedVehicleTypeId) return 0;
    const sp = servicePrices.find(
      p => p.service_id === selectedServiceId && p.vehicle_type_id === selectedVehicleTypeId
    );
    return sp?.price || 0;
  })();

  const activeExtras = extras
    .filter(e => (extraQtys[e.id] || 0) > 0)
    .map(e => ({ ...e, qty: extraQtys[e.id] }));

  const extrasTotal = activeExtras.reduce((sum, e) => sum + e.price * e.qty, 0);
  const subtotal = basePrice + extrasTotal;
  const total = Math.max(0, subtotal - discount);

  const setExtraQty = (id: string, qty: number) => {
    setExtraQtys(prev => ({ ...prev, [id]: Math.max(0, qty) }));
  };

  const resetForm = () => {
    setSelectedVehicleTypeId("");
    setSelectedServiceId("");
    setExtraQtys({});
    setPlate("");
    setPaymentMethod("Cash");
    setDiscount(0);
    setReceipt(null);
  };

  const handleSubmit = async () => {
    if (!selectedServiceId || !selectedVehicleTypeId || !user || !openShift) return;
    setIsSubmitting(true);

    const { data: sale, error } = await supabase.from("sales").insert({
      cashier_id: user.id,
      service_id: selectedServiceId,
      vehicle_type_id: selectedVehicleTypeId,
      shift_id: openShift.id,
      plate: plate || null,
      subtotal,
      discount,
      total,
      payment_method: paymentMethod.toLowerCase(),
      status: "paid",
    }).select("id").single();

    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
      setIsSubmitting(false);
      return;
    }

    // Insert sale extras
    if (sale && activeExtras.length > 0) {
      const extraRows = activeExtras.map(e => ({
        sale_id: sale.id,
        extra_id: e.id,
        qty: e.qty,
      }));
      await supabase.from("sale_extras").insert(extraRows);
    }

    setIsSubmitting(false);

    // Build receipt
    const selectedVt = vehicleTypes.find(v => v.id === selectedVehicleTypeId);
    const selectedSv = services.find(s => s.id === selectedServiceId);
    setReceipt({
      vehicleType: selectedVt?.name || "",
      service: selectedSv?.name || "",
      basePrice,
      extras: activeExtras.map(e => ({ name: e.name, price: e.price, qty: e.qty })),
      extrasTotal,
      subtotal,
      discount,
      total,
      paymentMethod,
      plate: plate || "",
      timestamp: new Date(),
    });
  };

  // --- Loading state ---
  if (shiftLoading) {
    return (
      <AppLayout>
        <div className="flex min-h-[60vh] items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
        </div>
      </AppLayout>
    );
  }

  // --- No open shift ---
  if (!openShift) {
    const canOpen = role === "admin" || role === "manager";
    return (
      <AppLayout>
        <div className="flex flex-col items-center justify-center min-h-[60vh] animate-fade-in">
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-muted mb-4">
            <Clock className="h-10 w-10 text-muted-foreground" />
          </div>
          <h2 className="text-xl font-bold mb-2">No open shift</h2>
          <p className="text-muted-foreground text-center mb-6">
            {canOpen ? "Open a shift first to start recording sales." : "Waiting for manager to open day."}
          </p>
          {canOpen && (
            <Button onClick={() => navigate("/shifts")} size="lg" className="touch-target text-lg font-bold px-12">
              Go to Shifts
            </Button>
          )}
        </div>
      </AppLayout>
    );
  }

  // --- Receipt ---
  if (receipt) {
    return (
      <AppLayout>
        <div className="max-w-md mx-auto animate-fade-in space-y-6">
          <div className="flex flex-col items-center pt-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-success mb-3">
              <Check className="h-8 w-8 text-success-foreground" />
            </div>
            <h2 className="text-2xl font-bold">Sale Complete</h2>
            <p className="text-sm text-muted-foreground">{format(receipt.timestamp, "MMM d, yyyy · h:mm a")}</p>
          </div>

          <Card>
            <CardContent className="p-5 space-y-3">
              <div className="flex items-center gap-2 text-muted-foreground mb-2">
                <ReceiptText className="h-4 w-4" />
                <span className="text-xs font-semibold uppercase tracking-wider">Receipt Summary</span>
              </div>

              <div className="flex justify-between">
                <span className="text-muted-foreground">Vehicle</span>
                <span className="font-medium">{receipt.vehicleType}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Service</span>
                <span className="font-medium">{receipt.service} — R{receipt.basePrice.toLocaleString()}</span>
              </div>
              {receipt.plate && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Plate</span>
                  <span className="font-medium">{receipt.plate}</span>
                </div>
              )}
              {receipt.extras.length > 0 && (
                <>
                  <div className="border-t pt-2 mt-1" />
                  {receipt.extras.map((e, i) => (
                    <div key={i} className="flex justify-between text-sm">
                      <span className="text-muted-foreground">{e.name} ×{e.qty}</span>
                      <span className="font-medium">R{(e.price * e.qty).toLocaleString()}</span>
                    </div>
                  ))}
                </>
              )}
              <div className="border-t pt-2 mt-1" />
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Subtotal</span>
                <span className="font-medium">R{receipt.subtotal.toLocaleString()}</span>
              </div>
              {receipt.discount > 0 && (
                <div className="flex justify-between text-sm text-destructive">
                  <span>Discount</span>
                  <span>-R{receipt.discount.toLocaleString()}</span>
                </div>
              )}
              <div className="flex justify-between text-lg border-t pt-3 mt-1">
                <span className="font-bold">Total</span>
                <span className="font-bold text-primary">R{receipt.total.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Payment</span>
                <span className="font-medium">{receipt.paymentMethod}</span>
              </div>
            </CardContent>
          </Card>

          <div className="flex gap-3">
            <Button
              variant="outline"
              size="lg"
              className="flex-1 touch-target text-lg font-bold gap-2"
              onClick={() => generateInvoicePdf(receipt)}
            >
              <Download className="h-5 w-5" /> Invoice
            </Button>
            <Button onClick={resetForm} size="lg" className="flex-1 touch-target text-lg font-bold">
              New Sale
            </Button>
          </div>
        </div>
      </AppLayout>
    );
  }

  // --- Sale Form ---
  const canSubmit = !!selectedServiceId && !!selectedVehicleTypeId && basePrice > 0;

  return (
    <AppLayout>
      <div className="space-y-5 max-w-lg mx-auto">
        <h1 className="text-2xl font-bold">New Sale</h1>

        {/* Vehicle Type Dropdown */}
        <div className="space-y-2">
          <Label className="text-base font-semibold">Vehicle Type</Label>
          <Select value={selectedVehicleTypeId} onValueChange={setSelectedVehicleTypeId}>
            <SelectTrigger className="touch-target bg-card">
              <SelectValue placeholder="Select vehicle type" />
            </SelectTrigger>
            <SelectContent className="bg-card z-50">
              {vehicleTypes.map(v => (
                <SelectItem key={v.id} value={v.id}>{v.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Service Dropdown */}
        <div className="space-y-2">
          <Label className="text-base font-semibold">Service</Label>
          <Select value={selectedServiceId} onValueChange={setSelectedServiceId}>
            <SelectTrigger className="touch-target bg-card">
              <SelectValue placeholder="Select service" />
            </SelectTrigger>
            <SelectContent className="bg-card z-50">
              {services.map(sv => {
                const price = selectedVehicleTypeId
                  ? servicePrices.find(p => p.service_id === sv.id && p.vehicle_type_id === selectedVehicleTypeId)?.price
                  : null;
                return (
                  <SelectItem key={sv.id} value={sv.id}>
                    {sv.name}{price != null ? ` — R${price}` : ""}
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
          {selectedServiceId && selectedVehicleTypeId && basePrice > 0 && (
            <p className="text-sm font-semibold text-primary">Base price: R{basePrice.toLocaleString()}</p>
          )}
          {selectedServiceId && selectedVehicleTypeId && basePrice === 0 && (
            <p className="text-sm text-destructive">No price set for this combination.</p>
          )}
        </div>

        {/* Plate */}
        <div className="space-y-2">
          <Label className="text-base font-semibold">Plate Number <span className="text-muted-foreground font-normal">(optional)</span></Label>
          <Input
            value={plate}
            onChange={(e) => setPlate(e.target.value.toUpperCase())}
            placeholder="ABC 1234"
            className="touch-target uppercase bg-card"
          />
        </div>

        {/* Extras with qty controls */}
        {extras.length > 0 && (
          <div className="space-y-2">
            <Label className="text-base font-semibold">Extras</Label>
            <div className="space-y-2">
              {extras.map((extra) => {
                const qty = extraQtys[extra.id] || 0;
                return (
                  <div
                    key={extra.id}
                    className={cn(
                      "flex items-center justify-between rounded-xl border-2 p-3 transition-all",
                      qty > 0 ? "border-primary bg-primary/5" : "border-border"
                    )}
                  >
                    <div>
                      <p className="font-medium">{extra.name}</p>
                      <p className="text-sm text-primary font-semibold">R{extra.price}</p>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-9 w-9"
                        onClick={() => setExtraQty(extra.id, qty - 1)}
                        disabled={qty === 0}
                      >
                        <Minus className="h-4 w-4" />
                      </Button>
                      <span className="w-8 text-center font-bold text-lg">{qty}</span>
                      <Button
                        variant="outline"
                        size="icon"
                        className="h-9 w-9"
                        onClick={() => setExtraQty(extra.id, qty + 1)}
                      >
                        <Plus className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Payment method buttons */}
        <div className="space-y-2">
          <Label className="text-base font-semibold">Payment Method</Label>
          <div className="grid grid-cols-4 gap-2">
            {paymentMethods.map((m) => (
              <Button
                key={m}
                variant={paymentMethod === m ? "default" : "outline"}
                onClick={() => setPaymentMethod(m)}
                className="touch-target"
              >
                {m}
              </Button>
            ))}
          </div>
        </div>

        {/* Discount - only manager/admin */}
        {canDiscount && (
          <div className="space-y-2">
            <Label className="text-base font-semibold">Discount (R)</Label>
            <Input
              type="number"
              value={discount || ""}
              onChange={(e) => setDiscount(Number(e.target.value) || 0)}
              placeholder="0"
              className="touch-target bg-card"
            />
          </div>
        )}

        {/* Summary */}
        {canSubmit && (
          <Card className="animate-fade-in">
            <CardContent className="p-4 space-y-1">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Base price</span>
                <span className="font-medium">R{basePrice.toLocaleString()}</span>
              </div>
              {extrasTotal > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">
                    Extras ({activeExtras.length})
                  </span>
                  <span className="font-medium">R{extrasTotal.toLocaleString()}</span>
                </div>
              )}
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Subtotal</span>
                <span className="font-medium">R{subtotal.toLocaleString()}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-sm text-destructive">
                  <span>Discount</span>
                  <span>-R{discount.toLocaleString()}</span>
                </div>
              )}
              <div className="flex justify-between border-t pt-2 mt-2">
                <span className="font-bold">Total</span>
                <span className="text-2xl font-bold text-primary">R{total.toLocaleString()}</span>
              </div>
            </CardContent>
          </Card>
        )}

        <Button
          onClick={handleSubmit}
          disabled={!canSubmit || isSubmitting}
          className="w-full touch-target text-lg font-bold"
          size="lg"
        >
          {isSubmitting ? "Saving..." : `Pay R${total.toLocaleString()}`}
        </Button>
      </div>
    </AppLayout>
  );
}
