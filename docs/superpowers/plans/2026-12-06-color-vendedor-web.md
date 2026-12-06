# Color por vendedor (web) — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** En Usuarios se elige el color de cada vendedor, y el mapa lo usa en el pin y el recorrido del vendedor, en el PDF del reporte y en los pines de sus clientes.

**Architecture:** Un selector reutilizable (`SelectorColorVendedorComponent`) en los formularios de crear y modificar usuario. En el mapa, una función pura `colorVendedor(padron, codigo, tipo)` reemplaza a `colorForVendedor`: usa el color del padrón y, si no hay, el automático de hoy. El pin del cliente toma el color de su vendedor asignado.

**Tech Stack:** Angular 20 (standalone, signals, reactive forms), Leaflet, Jasmine/Karma.

**Spec:** `dipalza_server/docs/superpowers/specs/2026-12-05-color-vendedor-design.md`. **API:** `dipalza_server/docs/superpowers/plans/2026-12-06-color-vendedor-server.md` (Global Constraints).

## Global Constraints

- **API**: `GET {apiUrl}/vendedores` → cada vendedor trae `color: string | null`. `GET {apiUrl}/vendedores/colores` → `[{codigo, tipo, nombre, color}]` (activos con color). Usuario: `UsuarioDTO.colorVendedor: string | null`; payloads de crear/actualizar llevan `colorVendedor?: string` — **ausente = sin cambios, `''` = quitar**. Errores: 400 `"Color inválido. Use el formato #rrggbb."`, 409 `"Ese color ya lo usa el vendedor {nombre}."` (se muestran tal cual, como los demás errores del formulario).
- **Cliente**: `ClientePosicionDTO.codigoVendedorCliente: string | null` (llega desde #144). El color del pin = color del vendedor `codigoVendedorCliente` con tipo `'0'`; si no tiene, el automático `colorForVendedor(\`${codigo}_0\`)`; si `codigoVendedorCliente` es null, `COLOR_CLIENTE` (`#2e86c1`).
- **Textos**: etiqueta `Color en el mapa`; botón `Automático`; aviso en línea si el color ya lo usa otro vendedor activo: `Ese color ya lo usa el vendedor {nombre}.` (se calcula con `/vendedores/colores` antes de guardar, excluyendo al propio vendedor; el 409 del server es la red de seguridad).
- **Selector**: `<input type="color">` con `<label>` asociado + vista previa del pin (mismo SVG de `iconoCliente`/vendedor con el color elegido) + botón `Automático`. Visible solo con "¿Es vendedor?" = Sí y un vendedor elegido.
- **Ventas lejos**: siguen en `#dc3545`.
- **Rama y PR**: `feat/color-vendedor` desde `origin/main` **después** de mergear #61; PR `feat: color por vendedor elegido en usuarios y usado en el mapa`. No correr `ng build` (escribe en la carpeta del server). Push/PR con autorización; tras el merge: release web → Sync Frontend.

## Review Focus

1. **El padrón llega después que las posiciones**: los pines de vendedor ya dibujados con el color automático se repintan con su color al llegar el padrón. Test `padronTardio_repintaMarcadoresDeVendedor` (Task 2).
2. **Abrir "Modificar" de un vendedor que ya tiene color**: el selector muestra su color y guardar sin tocarlo no envía `''`. Test `modificar_sinTocarColor_noLoQuita` (Task 1).
3. **Elegir el color de otro vendedor activo**: aviso en línea y el botón Guardar no envía. Test `selector_colorOcupado_muestraAvisoYBloquea` (Task 1).
4. **Cambiar "¿Es vendedor?" a No**: el selector desaparece y el payload no lleva `colorVendedor`. Test `noVendedor_noEnviaColor` (Task 1).
5. **Cliente cuyo vendedor no está en el padrón** (inactivo o tipo distinto): usa el automático, sin romper. Test `colorCliente_vendedorDesconocido_automatico` (Task 2).

---

### Task 0: Rama (manual)

- [ ] Tras mergear #61: avisar (`ng serve` corre desde esta carpeta), `git fetch origin && git switch -c feat/color-vendedor origin/main && git branch --unset-upstream`; commitear este plan: `docs: plan del color por vendedor en la web`.

### Task 1: Selector de color en Usuarios

**Files:**
- Create: `src/app/usuarios/selector-color-vendedor/selector-color-vendedor.component.{ts,html,scss,spec.ts}`
- Modify: `src/app/usuarios/models/model.ts` (`Usuario.colorVendedor`, payloads `colorVendedor?`, `VendedorColorDTO`)
- Modify: `src/app/usuarios/usuarios.service.ts` (`coloresOcupados(): Observable<VendedorColorDTO[]>`)
- Modify: `src/app/usuarios/crear-usuario/*`, `src/app/usuarios/modificar-usuario/*` (incluir el selector y el campo en el payload)
- Test: specs de los tres componentes

**Interfaces:**
- Produces: `SelectorColorVendedorComponent` — inputs `color: string | null`, `codigoVendedor: string | null`, `tipoVendedor: string | null`, `ocupados: VendedorColorDTO[]`; output `colorCambiado: EventEmitter<string | null>` (`null` = Automático); getter `conflicto: VendedorColorDTO | null` (color igual, sin distinguir mayúsculas, de otro vendedor).
- Regla de payload: el formulario guarda el color inicial; si no cambió, **no** incluye `colorVendedor`; si eligió Automático, envía `''`; si eligió otro, envía el color.

- [ ] **Step 1: Tests que fallan:** selector — `muestraColorActual`, `automatico_emiteNull`, `selector_colorOcupado_muestraAvisoYBloquea` (texto exacto con el nombre), `colorPropio_noEsConflicto`; crear — `crear_vendedorConColor_enviaColor`, `noVendedor_noEnviaColor`; modificar — `modificar_sinTocarColor_noLoQuita`, `modificar_automatico_enviaVacio`, `modificar_error409_muestraMensaje`.
- [ ] **Step 2:** `npx ng test --watch=false --browsers=ChromeHeadless --include='src/app/usuarios/**/*.spec.ts'` → FAIL.
- [ ] **Step 3:** Implementar (estilos y patrones de los formularios existentes; accesible por teclado).
- [ ] **Step 4:** Mismo comando → PASS.
- [ ] **Step 5:** Commit `feat: selector del color del vendedor en usuarios`.

### Task 2: Colores del padrón en el mapa y en el reporte

**Files:**
- Modify: `src/app/mapa/models/model.ts` (`VendedorDTO.color: string | null`)
- Modify: `src/app/mapa/vendor-color.ts` (agregar `colorVendedor(padron: VendedorDTO[], codigo: string, tipo: string): string`)
- Modify: `src/app/mapa/capa-clientes.ts` (`iconoCliente(color: string = COLOR_CLIENTE)`)
- Modify: `src/app/mapa/mapa.component.ts` (los 3 usos de `colorForVendedor`, el pin del cliente y el repintado al llegar el padrón)
- Modify: `src/app/mapa/reporte-ubicaciones/reporte-ubicaciones.service.ts` (usar `colorVendedor` con el padrón que ya recibe)
- Test: `vendor-color.spec.ts`, `capa-clientes.spec.ts`, `mapa.component.spec.ts`, spec del servicio de reporte

**Interfaces:**
- Consumes: API de Global Constraints.
- Produces: `colorVendedor(padron, codigo, tipo)` = `padron.find(v => v.codigo.trim() === codigo.trim() && v.tipo === tipo)?.color ?? colorForVendedor(\`${codigo}_${tipo}\`)`.

- [ ] **Step 1: Tests que fallan:** `colorVendedor_usaElDelPadron`, `colorVendedor_sinColor_automatico`, `iconoCliente_conColor`, `colorCliente_segunSuVendedor`, `colorCliente_vendedorDesconocido_automatico`, `colorCliente_sinVendedor_azul`, `padronTardio_repintaMarcadoresDeVendedor`, `trayectoria_usaColorDelPadron`, `reporte_usaColorDelPadron`.
- [ ] **Step 2:** `npx ng test --watch=false --browsers=ChromeHeadless --include='src/app/mapa/**/*.spec.ts'` → FAIL.
- [ ] **Step 3:** Implementar. Al llegar el padrón (`cargarPadronVendedores`), recorrer `this.markers` y `setIcon(this.createCustomIcon(colorVendedor(...)))`; si la capa Clientes está visible, redibujarla con los colores nuevos.
- [ ] **Step 4:** Mismo comando → PASS; `npx ng test --watch=false --browsers=ChromeHeadless` completo → PASS.
- [ ] **Step 5:** Commit `feat: el mapa y el reporte usan el color elegido de cada vendedor`.

### Task 3: Verificación manual y PR

- [ ] Con el server de `feat/color-vendedor` y la migración en pruebas: asignar colores a 2–3 vendedores en Usuarios y verificar en `ng serve` pin, recorrido, clientes y reporte.
- [ ] Push y PR con autorización; recordar release web → Sync Frontend.
