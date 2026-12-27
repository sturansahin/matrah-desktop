import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/auth/auth.guard';

export const routes: Routes = [
  {
    path: 'auth',
    canActivate: [guestGuard],
    children: [
      {
        path: 'login',
        loadComponent: () =>
          import('./features/auth/login/login.component').then((m) => m.LoginComponent)
      },
      {
        path: 'register',
        loadComponent: () =>
          import('./features/auth/register/register.component').then((m) => m.RegisterComponent)
      },
      { path: '', pathMatch: 'full', redirectTo: 'login' }
    ]
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/shell/shell.component').then((m) => m.ShellComponent),
    children: [
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./features/dashboard/dashboard.component').then((m) => m.DashboardComponent)
      },
      {
        path: 'settings',
        loadComponent: () =>
          import('./features/settings/company-settings.component').then(
            (m) => m.CompanySettingsComponent
          )
      },
      {
        path: 'accounts/:id/statement',
        loadComponent: () => import('./features/accounting/statement.component').then((m) => m.StatementComponent)
      },
      {
        path: 'accounts',
        loadComponent: () => import('./features/accounting/accounts.component').then((m) => m.AccountsComponent)
      },
      {
        path: 'inbox',
        loadComponent: () => import('./features/accounting/mock-inbox.component').then((m) => m.MockInboxComponent)
      },
      {
        path: 'xslt-studio',
        loadComponent: () => import('./features/accounting/xslt-studio.component').then((m) => m.XsltStudioComponent)
      },
      {
        path: 'products',
        loadComponent: () => import('./features/accounting/products.component').then((m) => m.ProductsComponent)
      },
      {
        path: 'invoices/:id/document',
        loadComponent: () => import('./features/accounting/invoice-document.component').then((m) => m.InvoiceDocumentComponent)
      },
      {
        path: 'invoices',
        loadComponent: () => import('./features/accounting/invoices.component').then((m) => m.InvoicesComponent)
      },
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' }
    ]
  },
  { path: '**', redirectTo: 'dashboard' }
];
