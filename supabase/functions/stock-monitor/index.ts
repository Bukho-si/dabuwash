import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Fetch stock items and recent movements
    const { data: items } = await supabase
      .from("stock_items")
      .select("*")
      .eq("active", true);

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const { data: movements } = await supabase
      .from("stock_movements")
      .select("*")
      .gte("created_at", thirtyDaysAgo.toISOString())
      .order("created_at", { ascending: true });

    if (!items || items.length === 0) {
      return new Response(JSON.stringify({ alerts: [], message: "No stock items found" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Build context for AI
    const stockSummary = items.map((item) => {
      const itemMovements = (movements || []).filter((m) => m.stock_item_id === item.id);
      const totalOut = itemMovements.filter((m) => m.type === "out").reduce((s, m) => s + Number(m.quantity), 0);
      const daysTracked = Math.max(1, Math.ceil((Date.now() - thirtyDaysAgo.getTime()) / (1000 * 60 * 60 * 24)));
      const dailyUsage = totalOut / daysTracked;
      const daysUntilEmpty = dailyUsage > 0 ? Math.round(item.quantity / dailyUsage) : null;

      return {
        name: item.name,
        quantity: item.quantity,
        unit: item.unit,
        min_threshold: item.min_threshold,
        daily_usage: Math.round(dailyUsage * 100) / 100,
        days_until_empty: daysUntilEmpty,
        below_threshold: item.quantity <= item.min_threshold,
      };
    });

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY not configured");

    const aiResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          {
            role: "system",
            content: `You are a stock management AI for a car wash business. Analyze inventory levels and usage patterns. Return structured alerts using the provided tool.`,
          },
          {
            role: "user",
            content: `Analyze this stock data and generate alerts:\n${JSON.stringify(stockSummary, null, 2)}`,
          },
        ],
        tools: [
          {
            type: "function",
            function: {
              name: "generate_alerts",
              description: "Generate stock alerts based on analysis",
              parameters: {
                type: "object",
                properties: {
                  alerts: {
                    type: "array",
                    items: {
                      type: "object",
                      properties: {
                        item_name: { type: "string" },
                        alert_type: { type: "string", enum: ["low_stock", "out_of_stock", "reorder_soon", "usage_spike"] },
                        message: { type: "string" },
                        severity: { type: "string", enum: ["info", "warning", "critical"] },
                      },
                      required: ["item_name", "alert_type", "message", "severity"],
                    },
                  },
                },
                required: ["alerts"],
              },
            },
          },
        ],
        tool_choice: { type: "function", function: { name: "generate_alerts" } },
      }),
    });

    if (!aiResponse.ok) {
      const errorText = await aiResponse.text();
      console.error("AI error:", aiResponse.status, errorText);
      
      // Fallback: generate basic alerts without AI
      const basicAlerts = stockSummary
        .filter((item) => item.below_threshold)
        .map((item) => ({
          item_name: item.name,
          alert_type: item.quantity === 0 ? "out_of_stock" : "low_stock",
          message: item.quantity === 0
            ? `${item.name} is out of stock!`
            : `${item.name} is low (${item.quantity} ${item.unit} remaining, threshold: ${item.min_threshold})`,
          severity: item.quantity === 0 ? "critical" : "warning",
        }));

      return new Response(JSON.stringify({ alerts: basicAlerts, ai_powered: false }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const aiData = await aiResponse.json();
    const toolCall = aiData.choices?.[0]?.message?.tool_calls?.[0];
    let alerts: any[] = [];

    if (toolCall?.function?.arguments) {
      const parsed = JSON.parse(toolCall.function.arguments);
      alerts = parsed.alerts || [];
    }

    // Save alerts to database
    for (const alert of alerts) {
      const matchingItem = items.find((i) => i.name === alert.item_name);
      if (matchingItem) {
        await supabase.from("stock_alerts").insert({
          stock_item_id: matchingItem.id,
          alert_type: alert.alert_type,
          message: alert.message,
          severity: alert.severity,
        });
      }
    }

    return new Response(JSON.stringify({ alerts, ai_powered: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("stock-monitor error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
