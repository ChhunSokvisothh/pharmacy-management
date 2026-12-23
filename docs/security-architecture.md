# Authentication and security

## Authentication decision

This application uses Django database-backed sessions with Django REST Framework's SessionAuthentication. It intentionally does not store JWT access or refresh tokens in browser localStorage.

The frontend and API are both first-party parts of one application. An HttpOnly session cookie is a better fit for this browser-only iPad workflow: JavaScript cannot read the session identifier, the browser sends it automatically, and Django can revoke it server-side at logout or account deactivation. JWT would add refresh-token rotation, revocation and storage complexity without a useful benefit for this deployment.

## Session behavior

- Successful login creates a Django session.
- Session lifetime is 30 days and refreshes during active use.
- The session cookie is HttpOnly and SameSite=Lax.
- Production cookies are Secure and HTTPS is enforced.
- A browser refresh or ordinary browser restart does not require another login while the session remains valid.
- Explicit logout invalidates the server-side session.
- Password changes and account disablement should be followed by session invalidation for that user.

## CSRF and CORS

- The frontend requests a CSRF token before every unsafe request.
- Django validates CSRF for login and authenticated session writes.
- Credentialed CORS is restricted to explicitly configured frontend origins.
- Production CSRF_TRUSTED_ORIGINS must contain the exact HTTPS frontend origin.
- Keep the frontend and API on the same site (for example, app.example.com and api.example.com). Avoid unrelated domains because Safari may block cross-site cookies.

## Authorization

- Authentication is mandatory in development and production.
- All API routes default to IsAuthenticated.
- Login and CSRF bootstrap are the only public authentication endpoints; health is a minimal public liveness endpoint.
- Do not rely on hidden frontend controls for authorization. Every privileged operation must be checked by the API.
- Django superuser access is reserved for system administration.

## Accounts and roles

Create the first administrator using:

    python manage.py createsuperuser

Use Django Groups for operational roles such as Administrator, Manager and Cashier. Add explicit DRF permissions before granting different roles access to purchasing, stock adjustments, refunds, reports or settings. Do not create shared accounts; each person should have an individual account so audit trails identify the operator.

## Deployment checklist

- Set DJANGO_SETTINGS_MODULE=config.settings.production.
- Set a long, unique DJANGO_SECRET_KEY in the hosting provider's secret manager.
- Set DJANGO_DEBUG=false and explicit ALLOWED_HOSTS.
- Set CORS_ALLOWED_ORIGINS and CSRF_TRUSTED_ORIGINS to the exact HTTPS frontend origin(s).
- Use HTTPS for both frontend and API.
- Keep DATABASE_URL private and require TLS to the managed database.
- Do not expose Django admin or API schema to the public internet without staff authentication and strong admin credentials.
- Back up PostgreSQL and test restoration.
- Review audit logs for sales, stock adjustments, voids, user changes and permission changes.
