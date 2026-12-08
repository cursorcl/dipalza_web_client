import { Route } from '@angular/router';
import { MainLayoutComponent } from './layout/app-layout/main-layout/main-layout.component';
import { AuthGuard } from './core/guard/auth.guard';
import { AdminGuard } from './core/guard/admin.guard';
import { rutaDeInicio } from './core/guard/inicio';
import { AuthLayoutComponent } from './layout/app-layout/auth-layout/auth-layout.component';
import { Page404Component } from './authentication/page404/page404.component';

export const APP_ROUTE: Route[] = [
    {
        path: '',
        component: MainLayoutComponent,
        canActivate: [AuthGuard],
        children: [
            { path: '', redirectTo: rutaDeInicio, pathMatch: 'full' },
            {
                path: 'dashboard',
                canActivate: [AdminGuard],
                loadComponent: () =>
                    import('./dashboard/dashboard.component').then((m) => m.DashboardComponent)
            },
            {
                path: 'mapa',
                loadComponent: () =>
                    import('./mapa/mapa.component').then((m) => m.MapaComponent)
            },
            {
                path: 'perfil',
                loadComponent: () =>
                    import('./perfil/cambiar-clave/cambiar-clave.component').then((m) => m.CambiarClaveComponent)
            },
            {
                path: 'ventas',
                loadChildren: () =>
                    import('./ventas/ventas.routes').then((m) => m.VENTAS_ROUTES)
            },
            {
                path: 'numerados',
                loadChildren: () =>
                    import('./numerados/numerados.routes').then((m) => m.NUMERADOS_ROUTES)
            },
            {
                path: 'listas-precio',
                canActivate: [AdminGuard],
                loadComponent: () =>
                    import('./listas-precio/listas-precio.component').then((m) => m.ListasPrecioComponent)
            },
            // La pantalla de Metas quedó dentro del dashboard; la dirección antigua lleva ahí.
            { path: 'metas', redirectTo: 'dashboard', pathMatch: 'full' },
            {
                path: 'reportes/clientes-vendedor',
                canActivate: [AdminGuard],
                loadComponent: () =>
                    import('./reportes/reporte-clientes/reporte-clientes.component').then((m) => m.ReporteClientesComponent)
            },
            {
                path: 'rutas-conduccion',
                canActivate: [AdminGuard],
                loadComponent: () =>
                    import('./rutas-conduccion/rutas-conduccion.component').then((m) => m.RutasConduccionComponent)
            },
            {
                path: 'horarios',
                canActivate: [AdminGuard],
                loadComponent: () =>
                    import('./horarios/horarios.component').then((m) => m.HorariosComponent)
            },
            {
                path: 'usuarios',
                canActivate: [AdminGuard],
                loadChildren: () =>
                    import('./usuarios/usuarios.routes').then((m) => m.USUARIOS_ROUTES)
            }

        ],
    },
    {
        path: 'authentication',
        component: AuthLayoutComponent,
        loadChildren: () =>
            import('./authentication/auth.routes').then((m) => m.AUTH_ROUTE),
    },
    { path: '**', component: Page404Component },
];
