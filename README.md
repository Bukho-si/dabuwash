# Dabu Wash Hub

Build a responsive web app called "Dabu Car Wash Manager".

Use Supabase for authentication and database.

Roles:
- admin
- manager
- cashier

Navigation rules:
Cashier: Dashboard, New Sale, Sales
Manager: Dashboard, New Sale, Sales, Shifts, Reports, Pricing (view only)
Admin: Full access including Pricing edit and Users

Design:
- Mobile-first
- Large buttons
- Minimal typing
- Clean professional theme
- Fast loading screens

After login, redirect to Today Dashboard.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://dabuwash.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/6cf8b928-6f5c-405d-bd5f-9fc9be15bfd1).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
