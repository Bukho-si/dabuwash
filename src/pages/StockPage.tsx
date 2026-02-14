import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import AppLayout from "@/components/AppLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import {
  Package,
  PlusCircle,
  ArrowDownCircle,
  ArrowUpCircle,
  AlertTriangle,
  Brain,
  Loader2,
} from "lucide-react";

interface StockItem {
  id: string;
  name: string;
  unit: string;
  quantity: number;
  min_threshold: number;
  cost_per_unit: number;
  active: boolean;
}

interface StockAlert {
  id: string;
  stock_item_id: string;
  alert_type: string;
  message: string;
  severity: string;
  dismissed: boolean;
  created_at: string;
}

export default function StockPage() {
  const { role } = useAuth();
  const { toast } = useToast();
  const [items, setItems] = useState<StockItem[]>([]);
  const [alerts, setAlerts] = useState<StockAlert[]>([]);
  const [loading, setLoading] = useState(true);
  const [aiLoading, setAiLoading] = useState(false);

  // New item form
  const [showAdd, setShowAdd] = useState(false);
  const [newName, setNewName] = useState("");
  const [newUnit, setNewUnit] = useState("liters");
  const [newQty, setNewQty] = useState("");
  const [newThreshold, setNewThreshold] = useState("5");
  const [newCost, setNewCost] = useState("");

  // Movement form
  const [showMovement, setShowMovement] = useState(false);
  const [moveItemId, setMoveItemId] = useState("");
  const [moveType, setMoveType] = useState<"in" | "out">("in");
  const [moveQty, setMoveQty] = useState("");
  const [moveNote, setMoveNote] = useState("");

  const fetchData = async () => {
    const [{ data: stockData }, { data: alertData }] = await Promise.all([
      supabase.from("stock_items").select("*").eq("active", true).order("name"),
      supabase.from("stock_alerts").select("*").eq("dismissed", false).order("created_at", { ascending: false }).limit(20),
    ]);
    setItems((stockData as StockItem[]) || []);
    setAlerts((alertData as StockAlert[]) || []);
    setLoading(false);
  };

  useEffect(() => { fetchData(); }, []);

  const addItem = async () => {
    if (!newName.trim()) return;
    const { error } = await supabase.from("stock_items").insert({
      name: newName.trim(),
      unit: newUnit,
      quantity: Number(newQty) || 0,
      min_threshold: Number(newThreshold) || 5,
      cost_per_unit: Number(newCost) || 0,
    });
    if (error) { toast({ title: "Error", description: error.message, variant: "destructive" }); return; }
    toast({ title: "Item added" });
    setShowAdd(false);
    setNewName(""); setNewQty(""); setNewCost("");
    fetchData();
  };

  const addMovement = async () => {
    if (!moveItemId || !moveQty) return;
    const qty = Number(moveQty);
    const { error: moveErr } = await supabase.from("stock_movements").insert({
      stock_item_id: moveItemId,
      type: moveType,
      quantity: qty,
      note: moveNote || null,
    });
    if (moveErr) { toast({ title: "Error", description: moveErr.message, variant: "destructive" }); return; }

    // Update item quantity
    const item = items.find(i => i.id === moveItemId);
    if (item) {
      const newQuantity = moveType === "in" ? item.quantity + qty : Math.max(0, item.quantity - qty);
      await supabase.from("stock_items").update({ quantity: newQuantity }).eq("id", moveItemId);
    }

    toast({ title: `Stock ${moveType === "in" ? "added" : "removed"}` });
    setShowMovement(false);
    setMoveQty(""); setMoveNote("");
    fetchData();
  };

  const runAiMonitor = async () => {
    setAiLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("stock-monitor");
      if (error) throw error;
      toast({
        title: data?.ai_powered ? "AI Analysis Complete" : "Basic Analysis Complete",
        description: `${data?.alerts?.length || 0} alerts generated`,
      });
      fetchData();
    } catch (e: any) {
      toast({ title: "Error", description: e.message, variant: "destructive" });
    }
    setAiLoading(false);
  };

  const dismissAlert = async (id: string) => {
    await supabase.from("stock_alerts").update({ dismissed: true }).eq("id", id);
    setAlerts(prev => prev.filter(a => a.id !== id));
  };

  const isManager = role === "admin" || role === "manager";

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Stock Management</h1>
            <p className="text-muted-foreground text-sm">AI-monitored cleaning supplies</p>
          </div>
          {isManager && (
            <div className="flex gap-2">
              <Button variant="outline" onClick={runAiMonitor} disabled={aiLoading}>
                {aiLoading ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Brain className="h-4 w-4 mr-2" />}
                AI Scan
              </Button>
            </div>
          )}
        </div>

        {/* AI Alerts */}
        {alerts.length > 0 && (
          <div className="space-y-2">
            {alerts.map(alert => (
              <Card key={alert.id} className={`border-l-4 ${alert.severity === "critical" ? "border-l-destructive" : alert.severity === "warning" ? "border-l-warning" : "border-l-primary"}`}>
                <CardContent className="flex items-center justify-between p-3">
                  <div className="flex items-center gap-3">
                    <AlertTriangle className={`h-4 w-4 ${alert.severity === "critical" ? "text-destructive" : "text-warning"}`} />
                    <div>
                      <p className="text-sm font-medium">{alert.message}</p>
                      <Badge variant="outline" className="mt-1 text-xs">{alert.alert_type.replace("_", " ")}</Badge>
                    </div>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => dismissAlert(alert.id)}>Dismiss</Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Action buttons */}
        {isManager && (
          <div className="flex gap-2">
            <Dialog open={showAdd} onOpenChange={setShowAdd}>
              <DialogTrigger asChild>
                <Button size="sm"><PlusCircle className="h-4 w-4 mr-2" /> Add Item</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>Add Stock Item</DialogTitle></DialogHeader>
                <div className="space-y-3">
                  <div><Label>Name</Label><Input value={newName} onChange={e => setNewName(e.target.value)} placeholder="e.g. Car Shampoo" /></div>
                  <div><Label>Unit</Label>
                    <Select value={newUnit} onValueChange={setNewUnit}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="liters">Liters</SelectItem>
                        <SelectItem value="units">Units</SelectItem>
                        <SelectItem value="kg">Kilograms</SelectItem>
                        <SelectItem value="bottles">Bottles</SelectItem>
                        <SelectItem value="packs">Packs</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div><Label>Initial Quantity</Label><Input type="number" value={newQty} onChange={e => setNewQty(e.target.value)} /></div>
                  <div><Label>Min Threshold</Label><Input type="number" value={newThreshold} onChange={e => setNewThreshold(e.target.value)} /></div>
                  <div><Label>Cost per Unit (R)</Label><Input type="number" value={newCost} onChange={e => setNewCost(e.target.value)} /></div>
                  <Button className="w-full" onClick={addItem}>Add Item</Button>
                </div>
              </DialogContent>
            </Dialog>

            <Dialog open={showMovement} onOpenChange={setShowMovement}>
              <DialogTrigger asChild>
                <Button size="sm" variant="outline"><ArrowDownCircle className="h-4 w-4 mr-2" /> Record Movement</Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>Record Stock Movement</DialogTitle></DialogHeader>
                <div className="space-y-3">
                  <div><Label>Item</Label>
                    <Select value={moveItemId} onValueChange={setMoveItemId}>
                      <SelectTrigger><SelectValue placeholder="Select item" /></SelectTrigger>
                      <SelectContent>{items.map(i => <SelectItem key={i.id} value={i.id}>{i.name}</SelectItem>)}</SelectContent>
                    </Select>
                  </div>
                  <div><Label>Type</Label>
                    <Select value={moveType} onValueChange={v => setMoveType(v as "in" | "out")}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="in">Stock In (received)</SelectItem>
                        <SelectItem value="out">Stock Out (used)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div><Label>Quantity</Label><Input type="number" value={moveQty} onChange={e => setMoveQty(e.target.value)} /></div>
                  <div><Label>Note (optional)</Label><Input value={moveNote} onChange={e => setMoveNote(e.target.value)} placeholder="e.g. Weekly delivery" /></div>
                  <Button className="w-full" onClick={addMovement}>
                    {moveType === "in" ? <ArrowDownCircle className="h-4 w-4 mr-2" /> : <ArrowUpCircle className="h-4 w-4 mr-2" />}
                    Record {moveType === "in" ? "Stock In" : "Stock Out"}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>
          </div>
        )}

        {/* Stock table */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Package className="h-5 w-5" /> Inventory</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {loading ? (
              <div className="p-8 text-center text-muted-foreground">Loading...</div>
            ) : items.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground">No stock items yet. Add your first item above.</div>
            ) : (
              <div className="overflow-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Item</TableHead>
                      <TableHead className="text-right">Qty</TableHead>
                      <TableHead className="text-right">Min</TableHead>
                      <TableHead className="text-right">Cost/Unit</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {items.map(item => (
                      <TableRow key={item.id}>
                        <TableCell className="font-medium">{item.name}<span className="text-muted-foreground text-xs ml-1">({item.unit})</span></TableCell>
                        <TableCell className="text-right font-bold">{item.quantity}</TableCell>
                        <TableCell className="text-right text-muted-foreground">{item.min_threshold}</TableCell>
                        <TableCell className="text-right">R{Number(item.cost_per_unit).toFixed(2)}</TableCell>
                        <TableCell>
                          {item.quantity === 0 ? (
                            <Badge variant="destructive">Out of Stock</Badge>
                          ) : item.quantity <= item.min_threshold ? (
                            <Badge variant="secondary" className="bg-warning/20 text-warning">Low</Badge>
                          ) : (
                            <Badge variant="secondary" className="bg-success/20 text-success">OK</Badge>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
