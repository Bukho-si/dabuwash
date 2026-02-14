

## Allow Managers to Add and Edit Prices

Currently, only admins can manage pricing. This plan updates both the frontend UI logic and the database security policies to also grant managers full pricing management capabilities.

### Changes Overview

**1. Frontend: Update `src/pages/Pricing.tsx`**
- Change the `isAdmin` variable to a broader `canEdit` check:
  ```
  const canEdit = role === "admin" || role === "manager";
  ```
- Replace all references to `isAdmin` with `canEdit` throughout the file (controls visibility of Add buttons, Edit buttons, Switches, and price edit cells).

**2. Database: Update RLS policies on 4 tables**
- Update the "Admin can manage" ALL policies on `services`, `vehicle_types`, `extras`, and `service_prices` to also allow managers. Each policy's USING expression changes from:
  ```
  has_role(auth.uid(), 'admin')
  ```
  to:
  ```
  has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'manager')
  ```

### Technical Details

**Migration SQL:**
```sql
DROP POLICY "Admin can manage services" ON public.services;
CREATE POLICY "Admin/Manager can manage services" ON public.services
  FOR ALL USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role));

DROP POLICY "Admin can manage vehicle_types" ON public.vehicle_types;
CREATE POLICY "Admin/Manager can manage vehicle_types" ON public.vehicle_types
  FOR ALL USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role));

DROP POLICY "Admin can manage extras" ON public.extras;
CREATE POLICY "Admin/Manager can manage extras" ON public.extras
  FOR ALL USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role));

DROP POLICY "Admin can manage service_prices" ON public.service_prices;
CREATE POLICY "Admin/Manager can manage service_prices" ON public.service_prices
  FOR ALL USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role));
```

**Frontend change in `Pricing.tsx`:**
- Line 23: `const isAdmin = role === "admin";` becomes `const canEdit = role === "admin" || role === "manager";`
- All ~12 occurrences of `isAdmin` replaced with `canEdit`

