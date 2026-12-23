# Implementation Plan

1. Foundation: Django configuration, React/Vite app, environment setup, health check, CI and database connection.
2. Domain foundation: business scoping, authentication, categories, products, product prices and migrations.
3. Inventory: receiving, adjustments, stock ledger, expiry buckets, FEFO and low-stock/expiry views.
4. POS: tablet-first cart, server-validated checkout, payment records, receipts and reversal flows.
5. Reporting: dashboard, daily/monthly sales, estimated gross profit, PDF and Excel exports.
6. Hardening: import preview/validation, automated tests, iPad Safari checks, backups, deployment and security review.

Do not add payroll, multi-branch operations, prescription workflows, loyalty, payment gateway integration or automated accounting to the initial release.
