
-- Drop existing tables in dependency order
DROP TABLE IF EXISTS public.sale_extras CASCADE;
DROP TABLE IF EXISTS public.sales CASCADE;
DROP TABLE IF EXISTS public.shifts CASCADE;
DROP TABLE IF EXISTS public.service_prices CASCADE;
DROP TABLE IF EXISTS public.extras CASCADE;
DROP TABLE IF EXISTS public.services CASCADE;
DROP TABLE IF EXISTS public.vehicle_types CASCADE;
DROP TABLE IF EXISTS public.user_roles CASCADE;
DROP TABLE IF EXISTS public.profiles CASCADE;

-- Create branches
CREATE TABLE public.branches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.branches ENABLE ROW LEVEL SECURITY;

-- Recreate profiles with branch_id
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  branch_id UUID REFERENCES public.branches(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Recreate user_roles (security best practice - roles separate from profiles)
CREATE TABLE public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role app_role NOT NULL DEFAULT 'cashier',
  UNIQUE(user_id, role)
);
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- Vehicle types
CREATE TABLE public.vehicle_types (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT true
);
ALTER TABLE public.vehicle_types ENABLE ROW LEVEL SECURITY;

-- Services
CREATE TABLE public.services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT true
);
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;

-- Service prices (per service + vehicle type combo)
CREATE TABLE public.service_prices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service_id UUID NOT NULL REFERENCES public.services(id) ON DELETE CASCADE,
  vehicle_type_id UUID NOT NULL REFERENCES public.vehicle_types(id) ON DELETE CASCADE,
  price NUMERIC(10,2) NOT NULL,
  UNIQUE(service_id, vehicle_type_id)
);
ALTER TABLE public.service_prices ENABLE ROW LEVEL SECURITY;

-- Extras
CREATE TABLE public.extras (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  price NUMERIC(10,2) NOT NULL,
  active BOOLEAN NOT NULL DEFAULT true
);
ALTER TABLE public.extras ENABLE ROW LEVEL SECURITY;

-- Shifts
CREATE TABLE public.shifts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id UUID REFERENCES public.branches(id),
  opened_by UUID REFERENCES auth.users(id),
  opened_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  closed_by UUID REFERENCES auth.users(id),
  closed_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'open',
  cash_expected NUMERIC(10,2) NOT NULL DEFAULT 0,
  cash_counted NUMERIC(10,2),
  variance NUMERIC(10,2)
);
ALTER TABLE public.shifts ENABLE ROW LEVEL SECURITY;

-- Sales
CREATE TABLE public.sales (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  branch_id UUID REFERENCES public.branches(id),
  shift_id UUID REFERENCES public.shifts(id),
  cashier_id UUID NOT NULL REFERENCES auth.users(id),
  vehicle_type_id UUID REFERENCES public.vehicle_types(id),
  service_id UUID REFERENCES public.services(id),
  plate TEXT,
  subtotal NUMERIC(10,2) NOT NULL DEFAULT 0,
  discount NUMERIC(10,2) NOT NULL DEFAULT 0,
  total NUMERIC(10,2) NOT NULL DEFAULT 0,
  payment_method TEXT NOT NULL DEFAULT 'cash',
  status TEXT NOT NULL DEFAULT 'completed',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.sales ENABLE ROW LEVEL SECURITY;

-- Sale extras
CREATE TABLE public.sale_extras (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sale_id UUID NOT NULL REFERENCES public.sales(id) ON DELETE CASCADE,
  extra_id UUID NOT NULL REFERENCES public.extras(id),
  qty INTEGER NOT NULL DEFAULT 1
);
ALTER TABLE public.sale_extras ENABLE ROW LEVEL SECURITY;

-- Update handle_new_user trigger function for new profiles schema
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'full_name', ''));
  
  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'cashier');
  
  RETURN NEW;
END;
$$;

-- RLS Policies

-- Branches: all authenticated can read, admin can manage
CREATE POLICY "Auth can view branches" ON public.branches FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admin can manage branches" ON public.branches FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- Profiles
CREATE POLICY "Auth can view profiles" ON public.profiles FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE TO authenticated USING (id = auth.uid());
CREATE POLICY "Trigger can insert profiles" ON public.profiles FOR INSERT TO authenticated WITH CHECK (id = auth.uid());

-- User roles
CREATE POLICY "Auth can view roles" ON public.user_roles FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admin can insert roles" ON public.user_roles FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admin can update roles" ON public.user_roles FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Admin can delete roles" ON public.user_roles FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- Vehicle types
CREATE POLICY "Auth can view vehicle_types" ON public.vehicle_types FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admin can manage vehicle_types" ON public.vehicle_types FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- Services
CREATE POLICY "Auth can view services" ON public.services FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admin can manage services" ON public.services FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- Service prices
CREATE POLICY "Auth can view service_prices" ON public.service_prices FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admin can manage service_prices" ON public.service_prices FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- Extras
CREATE POLICY "Auth can view extras" ON public.extras FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admin can manage extras" ON public.extras FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin'));

-- Shifts
CREATE POLICY "Auth can view shifts" ON public.shifts FOR SELECT TO authenticated USING (true);
CREATE POLICY "Auth can insert shifts" ON public.shifts FOR INSERT TO authenticated WITH CHECK (auth.uid() = opened_by);
CREATE POLICY "Auth can update shifts" ON public.shifts FOR UPDATE TO authenticated USING (true);

-- Sales
CREATE POLICY "Auth can view sales" ON public.sales FOR SELECT TO authenticated USING (true);
CREATE POLICY "Auth can insert sales" ON public.sales FOR INSERT TO authenticated WITH CHECK (auth.uid() = cashier_id);

-- Sale extras
CREATE POLICY "Auth can view sale_extras" ON public.sale_extras FOR SELECT TO authenticated USING (true);
CREATE POLICY "Auth can insert sale_extras" ON public.sale_extras FOR INSERT TO authenticated WITH CHECK (true);

-- Seed data
INSERT INTO public.branches (name) VALUES ('Main');

INSERT INTO public.vehicle_types (name) VALUES ('Sedan'), ('SUV'), ('Bakkie');

INSERT INTO public.services (name) VALUES ('Basic'), ('Deluxe'), ('Premium');

INSERT INTO public.extras (name, price) VALUES
  ('Wax', 50.00),
  ('Tire Shine', 30.00),
  ('Engine Wash', 80.00);
