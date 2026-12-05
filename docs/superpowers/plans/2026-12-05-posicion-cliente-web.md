# Posición del cliente (web) — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** El mapa muestra los clientes con posición registrada (todos, o los del vendedor consultado con el contador "N de M clientes registrados") y destaca las ventas hechas lejos de su cliente.

**Architecture:**
- La capa de clientes es una `L.LayerGroup` propia de `MapaComponent`, independiente de Recorrido/Ventas. Se activa con un botón **"Clientes"** siempre visible sobre el mapa. *(Decisión del plan: el selector Recorrido/Ventas/Ambos solo aparece con un vendedor y día consultados, y el spec pide ver los clientes también sin vendedor elegido; por eso "Clientes" es un botón aparte, no una cuarta opción del selector.)*
- Con un vendedor consultado (`consulta()` no nula) la capa muestra solo sus clientes y el contador; sin consulta, todos los clientes con posición.
- La lógica pura (marcadores, textos, colores) va en archivos nuevos y testeables, para no seguir agrandando `mapa.component.ts` (712 líneas).

**Tech Stack:** Angular 20 (signals, standalone), Leaflet, Jasmine/Karma.

**Spec:** `dipalza_server/docs/superpowers/specs/2026-12-04-posicion-cliente-design.md`. **API:** `dipalza_server/docs/superpowers/plans/2026-12-05-posicion-cliente-server.md` (Global Constraints).

## Global Constraints

- **Lectura**: `GET ${environment.apiUrl}/clientes/posiciones?codigoVendedor=XXX` (parámetro opcional) → `{ totalClientes: number, posiciones: ClientePosicionDTO[] }`, con `ClientePosicionDTO { rut, codigo, razon, direccion, latitud, longitud, precisionM: number|null, registradaEn: string, codigoVendedorRegistro, tipoVendedorRegistro }`. El filtro usa solo el **código** del vendedor (`cliente.codigo_vendedor`), no el tipo.
- **Ventas**: `VentaPosicionDTO` agrega `distanciaClienteMetros: number | null` y `lejosDelCliente: boolean | null` (el umbral lo aplica el server; la web no lo conoce).
- **Textos exactos**:
  - Botón: `Clientes` (con `aria-pressed`).
  - Contador (solo con vendedor consultado): `{N} de {M} clientes registrados`.
  - Popup del cliente: razón social en negrita, dirección, y `Registrado el {dd-MM-yyyy HH:mm} por {nombre del vendedor}` (nombre desde el padrón de vendedores del mapa; si no se encuentra, el código).
  - Popup de venta, línea nueva: `A {X} m del cliente` (X con separador de miles es-CL; ≥ 1000 m se muestra en km con un decimal: `A 1,2 km del cliente`), o `Cliente sin ubicación registrada` si la distancia es null.
  - Toasts: `No se pudo obtener los clientes` (error) y `Ningún cliente con ubicación registrada` (lista vacía).
- **Colores**: marcador de cliente `#2e86c1` (pin, reutilizar `createCustomIcon`); venta lejos `#dc3545`; un grupo de ventas va en rojo si **alguna** está lejos.
- **Estilo**: popups con `escaparHtml` como los existentes; accesible por teclado como el resto del mapa.
- **Rama y PR**: rama `feat/posicion-cliente` desde `origin/main` (avisar antes del `git switch`: `ng serve` corre desde esta carpeta); PR contra `main`, título `feat: vista de clientes en el mapa y ventas lejos de su cliente`. Push/PR solo con autorización.

## Review Focus

1. **Cambiar de vendedor con la capa Clientes activa**: la capa se recarga con los clientes del nuevo vendedor; una respuesta vieja que llega tarde se descarta. Test `clientes_cambioDeVendedor_descartaRespuestaVieja` (Task 2).
2. **Cerrar la consulta del vendedor con Clientes activa**: vuelve a mostrar todos los clientes y oculta el contador. Test `clientes_sinConsulta_muestraTodosSinContador` (Task 2).
3. **Razón social o dirección con caracteres HTML**: se escapan. Test `popupCliente_escapaHtml` (Task 1).
4. **Venta sin distancia (cliente sin posición o venta anterior)**: color normal y texto "Cliente sin ubicación registrada". Test `etiquetaDistancia_null` y `colorGrupo_sinDistancias_normal` (Task 1).
5. **Server viejo que no envía los campos nuevos** (`undefined`): se trata como null, sin romper. Test `etiquetaDistancia_undefined` (Task 1).

---

### Task 0: Rama (manual)

- [ ] Avisar al usuario y `git fetch origin && git switch -c feat/posicion-cliente origin/main && git branch --unset-upstream`; commitear este plan: `docs: plan de la posición del cliente en la web`.

### Task 1: Modelos, servicio y funciones puras

**Files:**
- Modify: `src/app/mapa/models/model.ts` (interfaces `ClientePosicionDTO`, `ClientesPosicionesDTO`; campos nuevos de `VentaPosicionDTO`)
- Create: `src/app/mapa/clientes-posicion.service.ts` (+ `.spec.ts`)
- Create: `src/app/mapa/capa-clientes.ts` (+ `.spec.ts`)
- Create: `src/app/mapa/distancia-venta.ts` (+ `.spec.ts`)

**Interfaces:**
- Produces:
  - `ClientesPosicionService.listar(codigoVendedor?: string): Observable<ClientesPosicionesDTO>`
  - `capa-clientes.ts`: `textoContador(registrados: number, total: number): string`, `contenidoPopupCliente(c: ClientePosicionDTO, nombreVendedor: string): string`
  - `distancia-venta.ts`: `etiquetaDistancia(metros: number | null | undefined): string`, `ventaLejos(v: VentaPosicionDTO): boolean` (`lejosDelCliente === true`), `colorGrupoVentas(ventas: VentaPosicionDTO[]): string` (`#dc3545` si alguna lejos, si no `COLOR_VENTA`; mover la constante `COLOR_VENTA = '#8e44ad'` aquí y exportarla)

- [ ] **Step 1: Tests que fallan**: servicio (HttpTestingController: con y sin `codigoVendedor`); `textoContador(34, 120)` → `'34 de 120 clientes registrados'`; `popupCliente_escapaHtml` (`'<b>X</b>'` aparece escapado); `etiquetaDistancia(80)` → `'A 80 m del cliente'`, `(1234)` → `'A 1,2 km del cliente'`, `etiquetaDistancia_null` → `'Cliente sin ubicación registrada'`, `etiquetaDistancia_undefined` → igual; `colorGrupo_algunaLejos_rojo`, `colorGrupo_sinDistancias_normal`.
- [ ] **Step 2:** `npx ng test --watch=false --include='src/app/mapa/{clientes-posicion.service,capa-clientes,distancia-venta}.spec.ts'` → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Mismo comando → PASS.
- [ ] **Step 5:** Commit `feat: modelos y funciones de la posición de clientes en el mapa`.

### Task 2: Capa Clientes en el mapa y ventas lejos

**Files:**
- Modify: `src/app/mapa/mapa.component.ts`, `mapa.component.html`, `mapa.component.scss`
- Test: `src/app/mapa/mapa.component.spec.ts` (agregar)

**Interfaces:**
- Consumes: Task 1.
- Produces en `MapaComponent`: `clientesVisibles = signal(false)`, `contadorClientes = signal<string | null>(null)`, `alternarClientes(): void`. La capa se recarga cuando cambia `consulta()` (efecto o en los puntos donde hoy se fija/limpia la consulta) y descarta respuestas cuya consulta ya no es la actual (mismo patrón que `cargarVentas`). Al activarla se ajusta la vista a los clientes (`fitBounds`, `maxZoom: 16`); en recargas por cambio de vendedor también.
- Ventas: `crearIconoVenta` recibe el color de `colorGrupoVentas(grupo.ventas)`; `etiquetaVenta` agrega la línea de `etiquetaDistancia(venta.distanciaClienteMetros)`.

- [ ] **Step 1: Tests que fallan**: `alternarClientes_activa_cargaTodosSinContador` (sin consulta, `listar()` sin parámetro), `clientes_conConsulta_filtraYMuestraContador`, `clientes_sinConsulta_muestraTodosSinContador`, `clientes_cambioDeVendedor_descartaRespuestaVieja`, `clientes_error_muestraToast`, `clientes_vacio_muestraToast`, `ventaLejos_marcadorRojo`, `popupVenta_muestraDistancia`.
- [ ] **Step 2:** `npx ng test --watch=false --include='src/app/mapa/mapa.component.spec.ts'` → FAIL.
- [ ] **Step 3:** Implementar. El botón y el contador van junto al selector de vista, visibles aunque no haya consulta.
- [ ] **Step 4:** Mismo comando → PASS; luego `npx ng test --watch=false` y `npx ng lint` (si existe) → sin errores nuevos.
- [ ] **Step 5:** Commit `feat: vista de clientes en el mapa y ventas lejos de su cliente destacadas`.

### Task 3: Verificación manual y PR

- [ ] Con el server de la rama `feat/posicion-cliente` corriendo y la migración aplicada en pruebas (si el usuario lo autoriza), registrar 2–3 posiciones con `curl` o desde la app y verificar en `ng serve`: capa Clientes sin y con vendedor, contador, popup, y una venta lejos en rojo.
- [ ] Push y PR solo con autorización. Recordar en el PR: release web → workflow **Sync Frontend** en el server.
