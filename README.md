# EcommerceAngular

This project was generated using [Angular CLI](https://github.com/angular/angular-cli) version 21.2.30.

## Development server

Install dependencies, then run the API and Angular app in separate terminals:

```bash
npm install
npm run start:api
```

```bash
npm start
```

Open `http://localhost:4200/`. Angular proxies `/api` requests to the API at `http://localhost:3000`. The API creates its SQLite database at `server/data/atelier.sqlite`; set `DATABASE_PATH` to use another file.

Customers can create an account or sign in from **My account**. Sessions use an HttpOnly, SameSite cookie; passwords are salted and hashed with scrypt. Signed-in customers can place orders from the shopping bag and see only their own order history. Order prices are calculated from the server's product catalog data, not from client-submitted prices.

## Stripe payments

Set `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` in the API server environment. Set `FRONTEND_URL` if the Angular app is not served at `http://localhost:4200`. Stripe Checkout redirects the customer back to the storefront, while `/api/payments/webhook` verifies Stripe's signature and creates the order only after `checkout.session.completed` reports a paid session.

For local webhook testing, forward Stripe events to `http://localhost:3000/api/payments/webhook` using the Stripe CLI. The API must receive the raw request body for signature verification, so do not add another JSON parser before this route.

## Admin customers

Set `ADMIN_EMAIL` in the API server environment to the email address that should have administrator access. Create an account for that email through the storefront's **My account** section, then sign in at `http://localhost:4200/admin/customers`. The API checks this allowlist on every customer-list request; changing the email in the browser does not grant access. The administrator account is excluded from the customer list.

For example, in PowerShell, set `$env:ADMIN_EMAIL = "admin@example.com"` before running `npm run start:api`. If the variable is unset, admin access remains disabled.

The starter includes Stripe Checkout and signed webhook handling, but does not collect shipping details or manage fulfillment. Deploy behind HTTPS and configure production operations, backups, and monitoring before using it for real customer orders.

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Running unit tests

To execute unit tests with the [Vitest](https://vitest.dev/) test runner, use the following command:

```bash
ng test
```

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.
