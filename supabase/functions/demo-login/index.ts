import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const DEMO_USERS = {
  admin: { email: "demo-admin@dabu.app", password: "demo-admin-2024", full_name: "Demo Admin", role: "admin" },
  manager: { email: "demo-manager@dabu.app", password: "demo-manager-2024", full_name: "Demo Manager", role: "manager" },
  cashier: { email: "demo-cashier@dabu.app", password: "demo-cashier-2024", full_name: "Demo Cashier", role: "cashier" },
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const supabaseAdmin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  const { role } = await req.json();
  const demo = DEMO_USERS[role as keyof typeof DEMO_USERS];
  if (!demo) return new Response(JSON.stringify({ error: "Invalid role" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });

  // Try sign in first
  const { data: signInData, error: signInError } = await supabaseAdmin.auth.signInWithPassword({
    email: demo.email,
    password: demo.password,
  });

  if (signInData?.session) {
    return new Response(JSON.stringify({ session: signInData.session }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }

  // Create user if doesn't exist
  const { data: newUser, error: createError } = await supabaseAdmin.auth.admin.createUser({
    email: demo.email,
    password: demo.password,
    email_confirm: true,
    user_metadata: { full_name: demo.full_name },
  });

  if (createError) {
    return new Response(JSON.stringify({ error: createError.message }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }

  // Update role from default cashier to the correct one
  if (demo.role !== "cashier" && newUser.user) {
    await supabaseAdmin.from("user_roles").update({ role: demo.role }).eq("user_id", newUser.user.id);
  }

  // Update profile name
  if (newUser.user) {
    await supabaseAdmin.from("profiles").update({ full_name: demo.full_name }).eq("user_id", newUser.user.id);
  }

  // Sign in the new user
  const { data: session } = await supabaseAdmin.auth.signInWithPassword({
    email: demo.email,
    password: demo.password,
  });

  return new Response(JSON.stringify({ session: session.session }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
});
