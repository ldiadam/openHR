# openHR API Endpoint Reference

Generated directly from [src/index.ts](../src/index.ts) and `src/routes/*.ts`. Total endpoints: **372**.

- Machine-readable OpenAPI 3.1.0 spec: [docs/openapi.json](./openapi.json)

## announcements (8)

| Method | Path | Auth | Roles | Module | Source |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/announcements` | jwt | - | announcements | `src/routes/announcements.ts` |
| `GET` | `/api/announcements/:id/acks` | jwt | owner_admin, manager | announcements | `src/routes/announcements.ts` |
| `POST` | `/api/announcements` | jwt | owner_admin, manager | announcements | `src/routes/announcements.ts` |
| `PUT` | `/api/announcements/:id` | jwt | owner_admin, manager | announcements | `src/routes/announcements.ts` |
| `POST` | `/api/announcements/:id/attachment` | jwt | owner_admin, manager | announcements | `src/routes/announcements.ts` |
| `GET` | `/api/announcements/:id/attachment` | jwt | - | announcements | `src/routes/announcements.ts` |
| `POST` | `/api/announcements/:id/ack` | jwt | - | announcements | `src/routes/announcements.ts` |
| `DELETE` | `/api/announcements/:id` | jwt | owner_admin, manager | announcements | `src/routes/announcements.ts` |

## assets (8)

| Method | Path | Auth | Roles | Module | Source |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/assets` | jwt | owner_admin, manager, finance | assets | `src/routes/assets.ts` |
| `GET` | `/api/assets/mine` | jwt | - | assets | `src/routes/assets.ts` |
| `GET` | `/api/assets/:id` | jwt | owner_admin, manager, finance | assets | `src/routes/assets.ts` |
| `POST` | `/api/assets` | jwt | owner_admin, manager | assets | `src/routes/assets.ts` |
| `PUT` | `/api/assets/:id` | jwt | owner_admin, manager | assets | `src/routes/assets.ts` |
| `DELETE` | `/api/assets/:id` | jwt | owner_admin, manager | assets | `src/routes/assets.ts` |
| `POST` | `/api/assets/:id/assign` | jwt | owner_admin, manager | assets | `src/routes/assets.ts` |
| `POST` | `/api/assets/:id/return` | jwt | owner_admin, manager | assets | `src/routes/assets.ts` |

## attendance (12)

| Method | Path | Auth | Roles | Module | Source |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/attendance/branch` | jwt | - | attendance | `src/routes/attendance.ts` |
| `POST` | `/api/attendance/clock` | jwt | - | attendance | `src/routes/attendance.ts` |
| `GET` | `/api/attendance/today` | jwt | - | attendance | `src/routes/attendance.ts` |
| `GET` | `/api/attendance/:id/photo` | jwt | - | attendance | `src/routes/attendance.ts` |
| `GET` | `/api/attendance/my` | jwt | - | attendance | `src/routes/attendance.ts` |
| `POST` | `/api/attendance/correction` | jwt | - | attendance | `src/routes/attendance.ts` |
| `GET` | `/api/attendance/corrections` | jwt | - | attendance | `src/routes/attendance.ts` |
| `POST` | `/api/attendance/corrections/:id/review` | jwt | owner_admin, manager | attendance | `src/routes/attendance.ts` |
| `POST` | `/api/attendance/import-fingerprint` | jwt | owner_admin | attendance | `src/routes/attendance.ts` |
| `POST` | `/api/attendance/kiosk/lookup` | jwt | owner_admin, manager | attendance | `src/routes/attendance.ts` |
| `POST` | `/api/attendance/kiosk/clock` | jwt | owner_admin, manager | attendance | `src/routes/attendance.ts` |
| `DELETE` | `/api/attendance/:id` | jwt | owner_admin, manager | attendance | `src/routes/attendance.ts` |

## auth (17)

| Method | Path | Auth | Roles | Module | Source |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/login` | public | - | - | `src/routes/auth.ts` |
| `POST` | `/api/auth/login/2fa` | public | - | - | `src/routes/auth.ts` |
| `POST` | `/api/auth/refresh` | public | - | - | `src/routes/auth.ts` |
| `POST` | `/api/auth/logout` | public | - | - | `src/routes/auth.ts` |
| `GET` | `/api/auth/me` | jwt | - | - | `src/routes/auth.ts` |
| `GET` | `/api/auth/calendar-token` | jwt | - | - | `src/routes/auth.ts` |
| `POST` | `/api/auth/request-reset` | public | - | - | `src/routes/auth.ts` |
| `GET` | `/api/auth/reset-info` | public | - | - | `src/routes/auth.ts` |
| `POST` | `/api/auth/confirm-reset` | public | - | - | `src/routes/auth.ts` |
| `GET` | `/api/auth/invite-info` | public | - | - | `src/routes/auth.ts` |
| `POST` | `/api/auth/accept-invite` | public | - | - | `src/routes/auth.ts` |
| `GET` | `/api/auth/invitations` | jwt | - | - | `src/routes/auth.ts` |
| `GET` | `/api/auth/2fa/status` | jwt | - | - | `src/routes/auth.ts` |
| `POST` | `/api/auth/2fa/setup` | jwt | - | - | `src/routes/auth.ts` |
| `POST` | `/api/auth/2fa/verify-setup` | jwt | - | - | `src/routes/auth.ts` |
| `POST` | `/api/auth/2fa/disable` | jwt | - | - | `src/routes/auth.ts` |
| `POST` | `/api/auth/change-password` | jwt | - | - | `src/routes/auth.ts` |

## benefits (5)

| Method | Path | Auth | Roles | Module | Source |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/benefits/plans` | jwt | - | benefits | `src/routes/benefits.ts` |
| `POST` | `/api/benefits/plans` | jwt | owner_admin | benefits | `src/routes/benefits.ts` |
| `PUT` | `/api/benefits/plans/:id` | jwt | owner_admin | benefits | `src/routes/benefits.ts` |
| `DELETE` | `/api/benefits/plans/:id` | jwt | owner_admin | benefits | `src/routes/benefits.ts` |
| `GET` | `/api/benefits/balances` | jwt | - | benefits | `src/routes/benefits.ts` |

## careers (9)

| Method | Path | Auth | Roles | Module | Source |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/public/careers/captcha` | public | - | - | `src/routes/careers.ts` |
| `GET` | `/api/public/careers` | public | - | - | `src/routes/careers.ts` |
| `GET` | `/api/public/careers/feed.json` | public | - | - | `src/routes/careers.ts` |
| `GET` | `/api/public/careers/feed.xml` | public | - | - | `src/routes/careers.ts` |
| `POST` | `/api/public/careers/apply` | public | - | - | `src/routes/careers.ts` |
| `POST` | `/api/public/careers/track/code` | public | - | - | `src/routes/careers.ts` |
| `POST` | `/api/public/careers/track/magic-link` | public | - | - | `src/routes/careers.ts` |
| `GET` | `/api/public/careers/track/verify` | public | - | - | `src/routes/careers.ts` |
| `GET` | `/api/public/careers/offer-letter` | public | - | - | `src/routes/careers.ts` |

## client-visits (5)

| Method | Path | Auth | Roles | Module | Source |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/client-visits` | jwt | - | attendance | `src/routes/client-visits.ts` |
| `POST` | `/api/client-visits/check-in` | jwt | - | attendance | `src/routes/client-visits.ts` |
| `POST` | `/api/client-visits/:id/check-out` | jwt | - | attendance | `src/routes/client-visits.ts` |
| `GET` | `/api/client-visits/:id/photo` | jwt | - | attendance | `src/routes/client-visits.ts` |
| `DELETE` | `/api/client-visits/:id` | jwt | owner_admin | attendance | `src/routes/client-visits.ts` |

## disciplinary (5)

| Method | Path | Auth | Roles | Module | Source |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/disciplinary` | jwt | - | disciplinary | `src/routes/disciplinary.ts` |
| `POST` | `/api/disciplinary` | jwt | owner_admin, manager | disciplinary | `src/routes/disciplinary.ts` |
| `PUT` | `/api/disciplinary/:id` | jwt | owner_admin, manager | disciplinary | `src/routes/disciplinary.ts` |
| `DELETE` | `/api/disciplinary/:id` | jwt | owner_admin | disciplinary | `src/routes/disciplinary.ts` |
| `GET` | `/api/disciplinary/:id/attachment` | jwt | - | disciplinary | `src/routes/disciplinary.ts` |

## employee-levels (11)

| Method | Path | Auth | Roles | Module | Source |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/levels` | jwt | - | - | `src/routes/employee-levels.ts` |
| `GET` | `/api/levels/presets` | jwt | - | - | `src/routes/employee-levels.ts` |
| `POST` | `/api/levels/presets/:key` | jwt | owner_admin | - | `src/routes/employee-levels.ts` |
| `POST` | `/api/levels` | jwt | owner_admin | - | `src/routes/employee-levels.ts` |
| `GET` | `/api/levels/hierarchy` | jwt | - | - | `src/routes/employee-levels.ts` |
| `PUT` | `/api/levels/hierarchy` | jwt | owner_admin | - | `src/routes/employee-levels.ts` |
| `PUT` | `/api/levels/:id` | jwt | owner_admin | - | `src/routes/employee-levels.ts` |
| `POST` | `/api/levels/reorder` | jwt | owner_admin | - | `src/routes/employee-levels.ts` |
| `DELETE` | `/api/levels/:id` | jwt | owner_admin | - | `src/routes/employee-levels.ts` |
| `POST` | `/api/levels/:id/assign` | jwt | owner_admin | - | `src/routes/employee-levels.ts` |
| `POST` | `/api/levels/simulate` | jwt | owner_admin | - | `src/routes/employee-levels.ts` |

## employees (22)

| Method | Path | Auth | Roles | Module | Source |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/employees` | jwt | - | - | `src/routes/employees.ts` |
| `GET` | `/api/employees/directory` | jwt | - | - | `src/routes/employees.ts` |
| `GET` | `/api/employees/celebrations` | jwt | - | - | `src/routes/employees.ts` |
| `GET` | `/api/employees/contract-alerts` | jwt | - | - | `src/routes/employees.ts` |
| `GET` | `/api/employees/:id` | jwt | - | - | `src/routes/employees.ts` |
| `GET` | `/api/employees/:id/profile` | jwt | - | - | `src/routes/employees.ts` |
| `POST` | `/api/employees` | jwt | owner_admin | - | `src/routes/employees.ts` |
| `PUT` | `/api/employees/:id` | jwt | owner_admin | - | `src/routes/employees.ts` |
| `PUT` | `/api/employees/:id/bank-details` | jwt | - | - | `src/routes/employees.ts` |
| `POST` | `/api/employees/:id/resend-invite` | jwt | owner_admin | - | `src/routes/employees.ts` |
| `DELETE` | `/api/employees/:id` | jwt | owner_admin | - | `src/routes/employees.ts` |
| `POST` | `/api/employees/bulk-import` | jwt | owner_admin | - | `src/routes/employees.ts` |
| `POST` | `/api/employees/:id/documents` | jwt | owner_admin | - | `src/routes/employees.ts` |
| `GET` | `/api/employees/:id/documents/:docId` | jwt | owner_admin | - | `src/routes/employees.ts` |
| `GET` | `/api/employees/:id/documents` | jwt | owner_admin | - | `src/routes/employees.ts` |
| `PUT` | `/api/employees/:id/contact` | jwt | - | - | `src/routes/employees.ts` |
| `GET` | `/api/employees/:id/severance` | jwt | owner_admin | - | `src/routes/employees.ts` |
| `POST` | `/api/employees/:id/unbind-device` | jwt | owner_admin | - | `src/routes/employees.ts` |
| `GET` | `/api/employees/:id/photo` | jwt | - | - | `src/routes/employees.ts` |
| `PUT` | `/api/employees/:id/photo` | jwt | - | - | `src/routes/employees.ts` |
| `DELETE` | `/api/employees/:id/photo` | jwt | - | - | `src/routes/employees.ts` |
| `PUT` | `/api/employees/:id/card-links` | jwt | - | - | `src/routes/employees.ts` |

## feed (6)

| Method | Path | Auth | Roles | Module | Source |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/feed` | jwt | - | feed | `src/routes/feed.ts` |
| `POST` | `/api/feed` | jwt | - | feed | `src/routes/feed.ts` |
| `POST` | `/api/feed/:id/react` | jwt | - | feed | `src/routes/feed.ts` |
| `POST` | `/api/feed/:id/comments` | jwt | - | feed | `src/routes/feed.ts` |
| `DELETE` | `/api/feed/:id` | jwt | - | feed | `src/routes/feed.ts` |
| `GET` | `/api/feed/:id/image` | jwt | - | feed | `src/routes/feed.ts` |

## kasbon (9)

| Method | Path | Auth | Roles | Module | Source |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/kasbon/requests` | jwt | - | claims | `src/routes/kasbon.ts` |
| `GET` | `/api/kasbon/requests` | jwt | - | claims | `src/routes/kasbon.ts` |
| `POST` | `/api/kasbon/requests/:id/review` | jwt | owner_admin, finance | claims | `src/routes/kasbon.ts` |
| `POST` | `/api/kasbon/reimbursements` | jwt | - | claims | `src/routes/kasbon.ts` |
| `GET` | `/api/kasbon/reimbursements` | jwt | - | claims | `src/routes/kasbon.ts` |
| `GET` | `/api/kasbon/reimbursements/:id/receipt` | jwt | - | claims | `src/routes/kasbon.ts` |
| `POST` | `/api/kasbon/reimbursements/:id/review` | jwt | owner_admin, finance, manager | claims | `src/routes/kasbon.ts` |
| `GET` | `/api/kasbon/claims/export-excel` | jwt | - | claims | `src/routes/kasbon.ts` |
| `GET` | `/api/kasbon/claims/export-all-zip` | jwt | owner_admin, finance, manager | claims | `src/routes/kasbon.ts` |

## leave (25)

| Method | Path | Auth | Roles | Module | Source |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/leave/types` | jwt | - | leave | `src/routes/leave.ts` |
| `POST` | `/api/leave/types` | jwt | owner_admin | leave | `src/routes/leave.ts` |
| `PUT` | `/api/leave/types/:id` | jwt | owner_admin | leave | `src/routes/leave.ts` |
| `DELETE` | `/api/leave/types/:id` | jwt | owner_admin | leave | `src/routes/leave.ts` |
| `GET` | `/api/leave/holidays` | jwt | - | leave | `src/routes/leave.ts` |
| `POST` | `/api/leave/holidays` | jwt | owner_admin | leave | `src/routes/leave.ts` |
| `POST` | `/api/leave/holidays/import-ics` | jwt | owner_admin | leave | `src/routes/leave.ts` |
| `PUT` | `/api/leave/holidays/:id` | jwt | owner_admin | leave | `src/routes/leave.ts` |
| `DELETE` | `/api/leave/holidays/:id` | jwt | owner_admin | leave | `src/routes/leave.ts` |
| `GET` | `/api/leave/balances` | jwt | - | leave | `src/routes/leave.ts` |
| `POST` | `/api/leave/adjust-balance` | jwt | owner_admin | leave | `src/routes/leave.ts` |
| `POST` | `/api/leave/requests` | jwt | - | leave | `src/routes/leave.ts` |
| `GET` | `/api/leave/requests/:id/attachment` | jwt | - | leave | `src/routes/leave.ts` |
| `GET` | `/api/leave/requests` | jwt | - | leave | `src/routes/leave.ts` |
| `POST` | `/api/leave/requests/:id/review` | jwt | owner_admin, manager | leave | `src/routes/leave.ts` |
| `GET` | `/api/leave/form/config` | jwt | - | leave | `src/routes/leave.ts` |
| `POST` | `/api/leave/applications` | jwt | - | leave | `src/routes/leave.ts` |
| `GET` | `/api/leave/applications` | jwt | - | leave | `src/routes/leave.ts` |
| `GET` | `/api/leave/sla-summary` | jwt | owner_admin | leave | `src/routes/leave.ts` |
| `GET` | `/api/leave/applications/:id` | jwt | - | leave | `src/routes/leave.ts` |
| `POST` | `/api/leave/applications/:id/admin-check` | jwt | owner_admin | leave | `src/routes/leave.ts` |
| `POST` | `/api/leave/applications/:id/management-decision` | jwt | owner_admin | leave | `src/routes/leave.ts` |
| `POST` | `/api/leave/applications/:id/override` | jwt | owner_admin | leave | `src/routes/leave.ts` |
| `DELETE` | `/api/leave/requests/:id` | jwt | owner_admin | leave | `src/routes/leave.ts` |
| `GET` | `/api/leave/applications/:id/print` | jwt | - | leave | `src/routes/leave.ts` |

## legal (4)

| Method | Path | Auth | Roles | Module | Source |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/privacy` | public | - | - | `src/routes/legal.ts` |
| `GET` | `/privacy-policy` | public | - | - | `src/routes/legal.ts` |
| `GET` | `/terms` | public | - | - | `src/routes/legal.ts` |
| `GET` | `/data-deletion` | public | - | - | `src/routes/legal.ts` |

## offboarding (8)

| Method | Path | Auth | Roles | Module | Source |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/offboarding` | jwt | owner_admin, manager, finance | offboarding | `src/routes/offboarding.ts` |
| `POST` | `/api/offboarding` | jwt | owner_admin, manager | offboarding | `src/routes/offboarding.ts` |
| `GET` | `/api/offboarding/:id` | jwt | owner_admin, manager, finance | offboarding | `src/routes/offboarding.ts` |
| `POST` | `/api/offboarding/:id/checklist` | jwt | owner_admin, manager | offboarding | `src/routes/offboarding.ts` |
| `POST` | `/api/offboarding/:id/checklist/:itemId/toggle` | jwt | owner_admin, manager, finance | offboarding | `src/routes/offboarding.ts` |
| `POST` | `/api/offboarding/:id/complete` | jwt | owner_admin | offboarding | `src/routes/offboarding.ts` |
| `PUT` | `/api/offboarding/:id` | jwt | owner_admin, manager | offboarding | `src/routes/offboarding.ts` |
| `DELETE` | `/api/offboarding/:id` | jwt | owner_admin, manager | offboarding | `src/routes/offboarding.ts` |

## office-expenses (9)

| Method | Path | Auth | Roles | Module | Source |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/office-expenses/plans` | jwt | ALLOWED_ROLES | office_expenses | `src/routes/office-expenses.ts` |
| `POST` | `/api/office-expenses/plans` | jwt | ALLOWED_ROLES | office_expenses | `src/routes/office-expenses.ts` |
| `PUT` | `/api/office-expenses/plans/:id` | jwt | ALLOWED_ROLES | office_expenses | `src/routes/office-expenses.ts` |
| `DELETE` | `/api/office-expenses/plans/:id` | jwt | ALLOWED_ROLES | office_expenses | `src/routes/office-expenses.ts` |
| `GET` | `/api/office-expenses/entries` | jwt | ALLOWED_ROLES | office_expenses | `src/routes/office-expenses.ts` |
| `POST` | `/api/office-expenses/entries/generate` | jwt | ALLOWED_ROLES | office_expenses | `src/routes/office-expenses.ts` |
| `POST` | `/api/office-expenses/entries` | jwt | ALLOWED_ROLES | office_expenses | `src/routes/office-expenses.ts` |
| `PUT` | `/api/office-expenses/entries/:id` | jwt | ALLOWED_ROLES | office_expenses | `src/routes/office-expenses.ts` |
| `DELETE` | `/api/office-expenses/entries/:id` | jwt | ALLOWED_ROLES | office_expenses | `src/routes/office-expenses.ts` |

## payroll (16)

| Method | Path | Auth | Roles | Module | Source |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/payroll/runs` | jwt | - | payroll | `src/routes/payroll.ts` |
| `POST` | `/api/payroll/runs` | jwt | owner_admin | payroll | `src/routes/payroll.ts` |
| `DELETE` | `/api/payroll/runs/:id` | jwt | owner_admin | payroll | `src/routes/payroll.ts` |
| `POST` | `/api/payroll/runs/thr` | jwt | owner_admin | payroll | `src/routes/payroll.ts` |
| `POST` | `/api/payroll/runs/:id/pull-inputs` | jwt | owner_admin | payroll | `src/routes/payroll.ts` |
| `GET` | `/api/payroll/runs/:id/exceptions` | jwt | - | payroll | `src/routes/payroll.ts` |
| `POST` | `/api/payroll/runs/:id/exceptions/:excId/resolve` | jwt | owner_admin | payroll | `src/routes/payroll.ts` |
| `POST` | `/api/payroll/runs/:id/exceptions/bulk-resolve` | jwt | owner_admin | payroll | `src/routes/payroll.ts` |
| `POST` | `/api/payroll/runs/:id/adjust-item` | jwt | owner_admin | payroll | `src/routes/payroll.ts` |
| `POST` | `/api/payroll/runs/:id/lock` | jwt | owner_admin | payroll | `src/routes/payroll.ts` |
| `POST` | `/api/payroll/runs/:id/pay` | jwt | owner_admin, finance | payroll | `src/routes/payroll.ts` |
| `GET` | `/api/payroll/runs/:id/recap` | jwt | - | payroll | `src/routes/payroll.ts` |
| `GET` | `/api/payroll/runs/:id/bank-file` | jwt | owner_admin, finance | payroll | `src/routes/payroll.ts` |
| `GET` | `/api/payroll/items/:id/payslip` | jwt | - | payroll | `src/routes/payroll.ts` |
| `GET` | `/api/payroll/my-payslips` | jwt | - | payroll | `src/routes/payroll.ts` |
| `GET` | `/api/payroll/tax-slips` | jwt | - | payroll | `src/routes/payroll.ts` |

## performance (11)

| Method | Path | Auth | Roles | Module | Source |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/performance` | jwt | - | performance | `src/routes/performance.ts` |
| `POST` | `/api/performance/cycles` | jwt | owner_admin, manager | performance | `src/routes/performance.ts` |
| `PUT` | `/api/performance/cycles/:id` | jwt | owner_admin, manager | performance | `src/routes/performance.ts` |
| `DELETE` | `/api/performance/cycles/:id` | jwt | owner_admin, manager | performance | `src/routes/performance.ts` |
| `POST` | `/api/performance/goals` | jwt | - | performance | `src/routes/performance.ts` |
| `PUT` | `/api/performance/goals/:id` | jwt | - | performance | `src/routes/performance.ts` |
| `DELETE` | `/api/performance/goals/:id` | jwt | - | performance | `src/routes/performance.ts` |
| `POST` | `/api/performance/reviews/:id/self` | jwt | - | performance | `src/routes/performance.ts` |
| `POST` | `/api/performance/reviews/:id/manager` | jwt | owner_admin, manager | performance | `src/routes/performance.ts` |
| `GET` | `/api/performance/reviews/:id` | jwt | - | performance | `src/routes/performance.ts` |
| `DELETE` | `/api/performance/reviews/:id` | jwt | owner_admin, manager | performance | `src/routes/performance.ts` |

## petty-cash (19)

| Method | Path | Auth | Roles | Module | Source |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/petty-cash/form/config` | jwt | - | petty_cash | `src/routes/petty-cash.ts` |
| `POST` | `/api/petty-cash/requests` | jwt | - | petty_cash | `src/routes/petty-cash.ts` |
| `GET` | `/api/petty-cash/requests` | jwt | - | petty_cash | `src/routes/petty-cash.ts` |
| `GET` | `/api/petty-cash/balance` | jwt | - | petty_cash | `src/routes/petty-cash.ts` |
| `GET` | `/api/petty-cash/requests/:id` | jwt | - | petty_cash | `src/routes/petty-cash.ts` |
| `POST` | `/api/petty-cash/requests/:id/approve` | jwt | ...REVIEW_ROLES | petty_cash | `src/routes/petty-cash.ts` |
| `POST` | `/api/petty-cash/requests/:id/reject` | jwt | ...REVIEW_ROLES | petty_cash | `src/routes/petty-cash.ts` |
| `POST` | `/api/petty-cash/requests/:id/cancel` | jwt | - | petty_cash | `src/routes/petty-cash.ts` |
| `POST` | `/api/petty-cash/requests/:id/expenses` | jwt | - | petty_cash | `src/routes/petty-cash.ts` |
| `PATCH` | `/api/petty-cash/requests/:id/expenses/:expenseId` | jwt | - | petty_cash | `src/routes/petty-cash.ts` |
| `PUT` | `/api/petty-cash/requests/:id/expenses/:expenseId` | jwt | - | petty_cash | `src/routes/petty-cash.ts` |
| `DELETE` | `/api/petty-cash/requests/:id/expenses/:expenseId` | jwt | - | petty_cash | `src/routes/petty-cash.ts` |
| `POST` | `/api/petty-cash/requests/:id/expenses/:expenseId/receipts` | jwt | - | petty_cash | `src/routes/petty-cash.ts` |
| `DELETE` | `/api/petty-cash/requests/:id/expenses/:expenseId/receipts/:receiptId` | jwt | - | petty_cash | `src/routes/petty-cash.ts` |
| `GET` | `/api/petty-cash/requests/:id/expenses/:expenseId/receipts/:receiptId` | jwt | - | petty_cash | `src/routes/petty-cash.ts` |
| `POST` | `/api/petty-cash/requests/:id/submit-report` | jwt | - | petty_cash | `src/routes/petty-cash.ts` |
| `POST` | `/api/petty-cash/requests/:id/report-approve` | jwt | ...REVIEW_ROLES | petty_cash | `src/routes/petty-cash.ts` |
| `POST` | `/api/petty-cash/requests/:id/settle` | jwt | ...REVIEW_ROLES | petty_cash | `src/routes/petty-cash.ts` |
| `POST` | `/api/petty-cash/requests/:id/report-reject` | jwt | ...REVIEW_ROLES | petty_cash | `src/routes/petty-cash.ts` |

## public-core (11)

| Method | Path | Auth | Roles | Module | Source |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/health` | none | - | - | `src/index.ts` |
| `GET` | `/api/public/company` | none | - | - | `src/index.ts` |
| `GET` | `/api/public/holidays.ics` | none | - | - | `src/index.ts` |
| `GET` | `/api/public/app-version` | none | - | - | `src/index.ts` |
| `GET` | `/api/public/connect-info` | none | - | - | `src/index.ts` |
| `GET` | `/api/public/company-logo` | none | - | - | `src/index.ts` |
| `GET` | `/api/public/id-card/:slug` | none | - | - | `src/index.ts` |
| `GET` | `/api/public/id-card/:slug/photo` | none | - | - | `src/index.ts` |
| `GET` | `/api/public/petty-cash/:id` | none | - | - | `src/index.ts` |
| `GET` | `/api/public/petty-cash/:id/receipts/:receiptId` | none | - | - | `src/index.ts` |
| `GET` | `/api/manifest.webmanifest` | jwt | - | - | `src/index.ts` |

## recruitment (16)

| Method | Path | Auth | Roles | Module | Source |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/recruitment` | jwt | owner_admin, manager | recruitment | `src/routes/recruitment.ts` |
| `POST` | `/api/recruitment/jobs` | jwt | owner_admin, manager | recruitment | `src/routes/recruitment.ts` |
| `PUT` | `/api/recruitment/jobs/:id` | jwt | owner_admin, manager | recruitment | `src/routes/recruitment.ts` |
| `DELETE` | `/api/recruitment/jobs/:id` | jwt | owner_admin, manager | recruitment | `src/routes/recruitment.ts` |
| `POST` | `/api/recruitment/candidates` | jwt | owner_admin, manager | recruitment | `src/routes/recruitment.ts` |
| `PUT` | `/api/recruitment/candidates/:id` | jwt | owner_admin, manager | recruitment | `src/routes/recruitment.ts` |
| `DELETE` | `/api/recruitment/candidates/:id` | jwt | owner_admin, manager | recruitment | `src/routes/recruitment.ts` |
| `POST` | `/api/recruitment/candidates/:id/hire` | jwt | owner_admin, manager | recruitment | `src/routes/recruitment.ts` |
| `POST` | `/api/recruitment/candidates/:id/cancel-hire` | jwt | owner_admin, manager | recruitment | `src/routes/recruitment.ts` |
| `GET` | `/api/recruitment/onboarding/:employeeId` | jwt | owner_admin, manager | recruitment | `src/routes/recruitment.ts` |
| `POST` | `/api/recruitment/onboarding/:taskId/toggle` | jwt | owner_admin, manager | recruitment | `src/routes/recruitment.ts` |
| `POST` | `/api/recruitment/candidates/:id/resume` | jwt | owner_admin, manager | recruitment | `src/routes/recruitment.ts` |
| `GET` | `/api/recruitment/candidates/:id/resume` | jwt | owner_admin, manager | recruitment | `src/routes/recruitment.ts` |
| `POST` | `/api/recruitment/candidates/:id/offer-letter` | jwt | owner_admin, manager | recruitment | `src/routes/recruitment.ts` |
| `GET` | `/api/recruitment/candidates/:id/offer-letter` | jwt | owner_admin, manager | recruitment | `src/routes/recruitment.ts` |
| `GET` | `/api/recruitment/onboarding` | jwt | owner_admin, manager | recruitment | `src/routes/recruitment.ts` |

## reports (11)

| Method | Path | Auth | Roles | Module | Source |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/reports/attendance-recap` | jwt | - | reports | `src/routes/reports.ts` |
| `GET` | `/api/reports/payroll-recap` | jwt | owner_admin, finance | reports | `src/routes/reports.ts` |
| `GET` | `/api/reports/headcount` | jwt | owner_admin, manager, finance | reports | `src/routes/reports.ts` |
| `GET` | `/api/reports/bpjs-tax-export` | jwt | owner_admin, finance | reports | `src/routes/reports.ts` |
| `GET` | `/api/reports/leave-balances` | jwt | - | reports | `src/routes/reports.ts` |
| `GET` | `/api/reports/pph21-1721a1` | jwt | owner_admin, finance | reports | `src/routes/reports.ts` |
| `GET` | `/api/reports/bpjs-programs` | jwt | owner_admin, finance | reports | `src/routes/reports.ts` |
| `GET` | `/api/reports/backup-data` | jwt | owner_admin | reports | `src/routes/reports.ts` |
| `GET` | `/api/reports/ebupot-a1` | jwt | owner_admin, finance | reports | `src/routes/reports.ts` |
| `GET` | `/api/reports/bpjs-sipp` | jwt | owner_admin, finance | reports | `src/routes/reports.ts` |
| `GET` | `/api/reports/accounting-journal` | jwt | owner_admin, finance | reports | `src/routes/reports.ts` |

## settings (43)

| Method | Path | Auth | Roles | Module | Source |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/settings/company` | jwt | - | - | `src/routes/settings.ts` |
| `PUT` | `/api/settings/company` | jwt | owner_admin | - | `src/routes/settings.ts` |
| `GET` | `/api/settings/modules` | jwt | - | - | `src/routes/settings.ts` |
| `PUT` | `/api/settings/modules` | jwt | owner_admin | - | `src/routes/settings.ts` |
| `POST` | `/api/settings/company/logo` | jwt | owner_admin | - | `src/routes/settings.ts` |
| `DELETE` | `/api/settings/company/logo` | jwt | owner_admin | - | `src/routes/settings.ts` |
| `POST` | `/api/settings/test-purelymail-api` | jwt | owner_admin | - | `src/routes/settings.ts` |
| `POST` | `/api/settings/test-smtp` | jwt | owner_admin | - | `src/routes/settings.ts` |
| `POST` | `/api/settings/test-purelymail` | jwt | owner_admin | - | `src/routes/settings.ts` |
| `GET` | `/api/settings/branches` | jwt | - | - | `src/routes/settings.ts` |
| `POST` | `/api/settings/branches` | jwt | owner_admin | - | `src/routes/settings.ts` |
| `PUT` | `/api/settings/branches/:id` | jwt | owner_admin | - | `src/routes/settings.ts` |
| `DELETE` | `/api/settings/branches/:id` | jwt | owner_admin | - | `src/routes/settings.ts` |
| `GET` | `/api/settings/departments` | jwt | - | - | `src/routes/settings.ts` |
| `POST` | `/api/settings/departments` | jwt | owner_admin | - | `src/routes/settings.ts` |
| `PUT` | `/api/settings/departments/:id` | jwt | owner_admin | - | `src/routes/settings.ts` |
| `DELETE` | `/api/settings/departments/:id` | jwt | owner_admin | - | `src/routes/settings.ts` |
| `GET` | `/api/settings/security` | jwt | - | - | `src/routes/settings.ts` |
| `PUT` | `/api/settings/security` | jwt | owner_admin | - | `src/routes/settings.ts` |
| `GET` | `/api/settings/security/events` | jwt | owner_admin, manager | - | `src/routes/settings.ts` |
| `GET` | `/api/settings/notifications` | jwt | owner_admin | - | `src/routes/settings.ts` |
| `GET` | `/api/settings/attendance` | jwt | - | - | `src/routes/settings.ts` |
| `PUT` | `/api/settings/attendance` | jwt | owner_admin | - | `src/routes/settings.ts` |
| `GET` | `/api/settings/payroll` | jwt | owner_admin, finance | - | `src/routes/settings.ts` |
| `PUT` | `/api/settings/payroll` | jwt | owner_admin | - | `src/routes/settings.ts` |
| `GET` | `/api/settings/audit-logs` | jwt | owner_admin | - | `src/routes/settings.ts` |
| `GET` | `/api/settings/tax-entities` | jwt | - | - | `src/routes/settings.ts` |
| `POST` | `/api/settings/tax-entities` | jwt | owner_admin | - | `src/routes/settings.ts` |
| `DELETE` | `/api/settings/tax-entities/:id` | jwt | owner_admin | - | `src/routes/settings.ts` |
| `GET` | `/api/settings/bank-accounts` | jwt | - | - | `src/routes/settings.ts` |
| `POST` | `/api/settings/bank-accounts` | jwt | owner_admin | - | `src/routes/settings.ts` |
| `DELETE` | `/api/settings/bank-accounts/:id` | jwt | owner_admin | - | `src/routes/settings.ts` |
| `GET` | `/api/settings/backup` | jwt | owner_admin | - | `src/routes/settings.ts` |
| `GET` | `/api/settings/app-version` | jwt | - | - | `src/routes/settings.ts` |
| `PUT` | `/api/settings/app-version` | jwt | owner_admin | - | `src/routes/settings.ts` |
| `GET` | `/api/settings/webhooks` | jwt | owner_admin | - | `src/routes/settings.ts` |
| `POST` | `/api/settings/webhooks` | jwt | owner_admin | - | `src/routes/settings.ts` |
| `PUT` | `/api/settings/webhooks/:id` | jwt | owner_admin | - | `src/routes/settings.ts` |
| `DELETE` | `/api/settings/webhooks/:id` | jwt | owner_admin | - | `src/routes/settings.ts` |
| `GET` | `/api/settings/webhooks/:id/deliveries` | jwt | owner_admin | - | `src/routes/settings.ts` |
| `POST` | `/api/settings/webhooks/:id/test` | jwt | owner_admin | - | `src/routes/settings.ts` |
| `GET` | `/api/settings/2fa-policy` | jwt | owner_admin | - | `src/routes/settings.ts` |
| `PUT` | `/api/settings/2fa-policy` | jwt | owner_admin | - | `src/routes/settings.ts` |

## shifts (14)

| Method | Path | Auth | Roles | Module | Source |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/shifts/patterns` | jwt | - | shifts | `src/routes/shifts.ts` |
| `POST` | `/api/shifts/patterns` | jwt | owner_admin | shifts | `src/routes/shifts.ts` |
| `PUT` | `/api/shifts/patterns/:id` | jwt | owner_admin | shifts | `src/routes/shifts.ts` |
| `DELETE` | `/api/shifts/patterns/:id` | jwt | owner_admin | shifts | `src/routes/shifts.ts` |
| `GET` | `/api/shifts/roster` | jwt | - | shifts | `src/routes/shifts.ts` |
| `POST` | `/api/shifts/roster/batch` | jwt | owner_admin, manager | shifts | `src/routes/shifts.ts` |
| `POST` | `/api/shifts/overtime/requests` | jwt | - | shifts | `src/routes/shifts.ts` |
| `GET` | `/api/shifts/overtime/requests` | jwt | - | shifts | `src/routes/shifts.ts` |
| `POST` | `/api/shifts/overtime/requests/:id/review` | jwt | owner_admin, manager | shifts | `src/routes/shifts.ts` |
| `POST` | `/api/shifts/generate-roster` | jwt | owner_admin, manager | shifts | `src/routes/shifts.ts` |
| `GET` | `/api/shifts/swaps` | jwt | - | shifts | `src/routes/shifts.ts` |
| `POST` | `/api/shifts/swaps` | jwt | - | shifts | `src/routes/shifts.ts` |
| `POST` | `/api/shifts/swaps/:id/respond` | jwt | - | shifts | `src/routes/shifts.ts` |
| `POST` | `/api/shifts/swaps/:id/review` | jwt | owner_admin, manager | shifts | `src/routes/shifts.ts` |

## signing (17)

| Method | Path | Auth | Roles | Module | Source |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/hr/document-templates` | jwt | - | - | `src/routes/signing.ts` |
| `POST` | `/api/hr/document-templates` | jwt | - | - | `src/routes/signing.ts` |
| `POST` | `/api/hr/document-templates/:id/deactivate` | jwt | - | - | `src/routes/signing.ts` |
| `PUT` | `/api/hr/document-templates/:id` | jwt | - | - | `src/routes/signing.ts` |
| `DELETE` | `/api/hr/document-templates/:id` | jwt | - | - | `src/routes/signing.ts` |
| `POST` | `/api/hr/signing-requests` | jwt | - | signing | `src/routes/signing.ts` |
| `GET` | `/api/hr/signing-requests` | jwt | - | signing | `src/routes/signing.ts` |
| `GET` | `/api/hr/signing-requests/:id` | jwt | - | signing | `src/routes/signing.ts` |
| `POST` | `/api/hr/signing-requests/preview-signers` | jwt | - | signing | `src/routes/signing.ts` |
| `POST` | `/api/hr/signing-requests/:id/sync` | jwt | - | signing | `src/routes/signing.ts` |
| `POST` | `/api/hr/signing-requests/:id/resend` | jwt | - | signing | `src/routes/signing.ts` |
| `POST` | `/api/hr/signing-requests/:id/supersede` | jwt | - | signing | `src/routes/signing.ts` |
| `DELETE` | `/api/hr/signing-requests/:id` | jwt | - | signing | `src/routes/signing.ts` |
| `GET` | `/api/hr/employees/:id/documents` | jwt | - | - | `src/routes/signing.ts` |
| `GET` | `/api/hr/signing-documents/:id/download` | jwt | - | signing | `src/routes/signing.ts` |
| `POST` | `/api/hr/signing-requests/bulk-policy-ack` | jwt | - | signing | `src/routes/signing.ts` |
| `GET` | `/api/hr/signing-requests/ack-status` | jwt | - | signing | `src/routes/signing.ts` |

## surveys (5)

| Method | Path | Auth | Roles | Module | Source |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/surveys` | jwt | - | surveys | `src/routes/surveys.ts` |
| `POST` | `/api/surveys` | jwt | owner_admin, manager | surveys | `src/routes/surveys.ts` |
| `POST` | `/api/surveys/:id/respond` | jwt | - | surveys | `src/routes/surveys.ts` |
| `PUT` | `/api/surveys/:id` | jwt | owner_admin, manager | surveys | `src/routes/surveys.ts` |
| `DELETE` | `/api/surveys/:id` | jwt | owner_admin | surveys | `src/routes/surveys.ts` |

## tasks (11)

| Method | Path | Auth | Roles | Module | Source |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/tasks/meta` | jwt | - | tasks | `src/routes/tasks.ts` |
| `GET` | `/api/tasks` | jwt | - | tasks | `src/routes/tasks.ts` |
| `POST` | `/api/tasks` | jwt | - | tasks | `src/routes/tasks.ts` |
| `GET` | `/api/tasks/:id` | jwt | - | tasks | `src/routes/tasks.ts` |
| `POST` | `/api/tasks/:id/attachments` | jwt | - | tasks | `src/routes/tasks.ts` |
| `GET` | `/api/tasks/:id/attachments/:attachmentId` | jwt | - | tasks | `src/routes/tasks.ts` |
| `POST` | `/api/tasks/:id/action` | jwt | - | tasks | `src/routes/tasks.ts` |
| `POST` | `/api/tasks/:id/handover` | jwt | - | tasks | `src/routes/tasks.ts` |
| `POST` | `/api/tasks/:id/reschedule` | jwt | - | tasks | `src/routes/tasks.ts` |
| `POST` | `/api/tasks/:id/close` | jwt | - | tasks | `src/routes/tasks.ts` |
| `POST` | `/api/tasks/:id/approve` | jwt | - | tasks | `src/routes/tasks.ts` |

## templates (6)

| Method | Path | Auth | Roles | Module | Source |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/templates/:key` | jwt | - | - | `src/routes/templates.ts` |
| `PUT` | `/api/templates/:key` | jwt | owner_admin | - | `src/routes/templates.ts` |
| `POST` | `/api/templates/claim_sheet/upload` | jwt | owner_admin | - | `src/routes/templates.ts` |
| `GET` | `/api/templates/claim_sheet/starter-xlsx` | jwt | owner_admin | - | `src/routes/templates.ts` |
| `POST` | `/api/templates/claim_sheet/preview` | jwt | owner_admin | - | `src/routes/templates.ts` |
| `POST` | `/api/templates/:key/reset` | jwt | owner_admin | - | `src/routes/templates.ts` |

## tickets (5)

| Method | Path | Auth | Roles | Module | Source |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/tickets` | jwt | - | helpdesk | `src/routes/tickets.ts` |
| `GET` | `/api/tickets/:id` | jwt | - | helpdesk | `src/routes/tickets.ts` |
| `POST` | `/api/tickets` | jwt | - | helpdesk | `src/routes/tickets.ts` |
| `POST` | `/api/tickets/:id/reply` | jwt | - | helpdesk | `src/routes/tickets.ts` |
| `PUT` | `/api/tickets/:id` | jwt | owner_admin, manager, finance | helpdesk | `src/routes/tickets.ts` |

## timesheets (8)

| Method | Path | Auth | Roles | Module | Source |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/timesheets/projects` | jwt | - | timesheets | `src/routes/timesheets.ts` |
| `POST` | `/api/timesheets/projects` | jwt | owner_admin, manager, finance | timesheets | `src/routes/timesheets.ts` |
| `PUT` | `/api/timesheets/projects/:id` | jwt | owner_admin, manager, finance | timesheets | `src/routes/timesheets.ts` |
| `DELETE` | `/api/timesheets/projects/:id` | jwt | owner_admin | timesheets | `src/routes/timesheets.ts` |
| `GET` | `/api/timesheets/entries` | jwt | - | timesheets | `src/routes/timesheets.ts` |
| `POST` | `/api/timesheets/entries` | jwt | - | timesheets | `src/routes/timesheets.ts` |
| `POST` | `/api/timesheets/entries/:id/review` | jwt | owner_admin, manager, finance | timesheets | `src/routes/timesheets.ts` |
| `DELETE` | `/api/timesheets/entries/:id` | jwt | - | timesheets | `src/routes/timesheets.ts` |

## training (10)

| Method | Path | Auth | Roles | Module | Source |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/training` | jwt | - | training | `src/routes/training.ts` |
| `POST` | `/api/training` | jwt | owner_admin, manager | training | `src/routes/training.ts` |
| `PUT` | `/api/training/:id` | jwt | owner_admin, manager | training | `src/routes/training.ts` |
| `DELETE` | `/api/training/:id` | jwt | owner_admin | training | `src/routes/training.ts` |
| `POST` | `/api/training/:id/enroll` | jwt | - | training | `src/routes/training.ts` |
| `POST` | `/api/training/:id/enrollments/:enrollmentId/status` | jwt | owner_admin, manager | training | `src/routes/training.ts` |
| `GET` | `/api/training/certifications` | jwt | - | training | `src/routes/training.ts` |
| `POST` | `/api/training/certifications` | jwt | - | training | `src/routes/training.ts` |
| `DELETE` | `/api/training/certifications/:id` | jwt | - | training | `src/routes/training.ts` |
| `GET` | `/api/training/certifications/:id/file` | jwt | - | training | `src/routes/training.ts` |

## travel (5)

| Method | Path | Auth | Roles | Module | Source |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/travel` | jwt | - | travel | `src/routes/travel.ts` |
| `POST` | `/api/travel` | jwt | - | travel | `src/routes/travel.ts` |
| `POST` | `/api/travel/:id/review` | jwt | owner_admin, manager, finance | travel | `src/routes/travel.ts` |
| `GET` | `/api/travel/:id/expenses` | jwt | - | travel | `src/routes/travel.ts` |
| `POST` | `/api/travel/:id/expenses` | jwt | - | travel | `src/routes/travel.ts` |

## webhooks (1)

| Method | Path | Auth | Roles | Module | Source |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `POST` | `/webhooks/docuseal` | public | - | - | `src/routes/webhooks.ts` |
