# Horario de jornada por vendedor (web): sección "Horarios" de administración — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Nueva sección **"Horarios"**, solo para administradores, con cinco pestañas:
- horario base;
- horario por vendedor, con total semanal y aviso sobre 42 h;
- feriados, con botón de importación;
- horarios especiales por fecha;
- tabla de jornadas registradas.

**Architecture:**
- **Ruta:** `horarios`, con `AdminGuard` y `loadComponent`, igual que `rutas-conduccion`.
- **Componentes:** un componente contenedor con pestañas `NgbNav` (`@ng-bootstrap/ng-bootstrap`, ya instalado) y un componente por pestaña.
- **Grilla semanal:** el componente `SemanaEditorComponent` se reutiliza en el horario base y en el de cada vendedor.
- **Datos:** todos pasan por `HorariosService`. La web **no** resuelve la agenda; la consulta a la API.
- **Cálculo de horas:** la web solo lo repite para mostrar el total mientras se edita. El valor guardado lo devuelve el server en `minutosSemana`.

**Tech Stack:** Angular 20 (componentes standalone, control flow `@if`/`@for`), Bootstrap 5, ng-bootstrap 19, sweetalert2 (toasts en `usuarios/toast.util.ts`), Jasmine + Karma.

**Spec:** `dipalza_server/docs/superpowers/specs/2026-12-02-horario-jornada-vendedor-design.md`. La API ya está implementada y probada contra Postgres de pruebas, en la rama `feat/horario-jornada-vendedor` de dipalza_server; el plan del server está en `dipalza_server/docs/superpowers/plans/2026-12-02-horario-jornada-vendedor-server.md`.

## Global Constraints

### API

Base: `${environment.apiUrl}/admin/horarios`. Todas las rutas exigen `ROLE_ADMIN`.

| Método y ruta | Cuerpo / parámetros | Respuesta |
|---|---|---|
| `GET /base` | | `HorarioSemanal` |
| `PUT /base` | `HorarioSemanal` | `HorarioSemanal` |
| `GET /vendedores` | | `HorarioVendedorFila[]` |
| `GET /vendedores/{codigo}/{tipo}` | | `HorarioSemanal` |
| `PUT /vendedores/{codigo}/{tipo}` | `HorarioSemanal` | `HorarioSemanal` |
| `DELETE /vendedores/{codigo}/{tipo}` | | 204, vuelve al base |
| `GET /vendedores/{codigo}/{tipo}/agenda` | `?desde=yyyy-MM-dd&dias=n` (1..62) | `DiaAgenda[]` |
| `GET /feriados` | `?anio=yyyy` | `Feriado[]` |
| `PUT /feriados/{fecha}` | `{descripcion}` | `Feriado` |
| `DELETE /feriados/{fecha}` | | 204 |
| `POST /feriados/importar` | `?anio=yyyy` | `{agregados: number}`; si la API externa falla, 502 con `{message}` |
| `GET /especiales` | `?desde&hasta[&codigo&tipo]` | `HorarioEspecial[]` |
| `PUT /especiales/{codigo}/{tipo}/{fecha}` | `HorarioEspecial` | `HorarioEspecial` |
| `DELETE /especiales/{codigo}/{tipo}/{fecha}` | | 204 |
| `GET /jornadas` | `?desde&hasta[&codigo&tipo]` (≤ 62 días; código y tipo juntos) | `JornadaFila[]` |

### Tipos

Son exactamente los del server:
- `DiaHorario { diaSemana: number /*1=lunes..7=domingo*/; trabaja: boolean; entrada: string | null /*'HH:mm'*/; salida: string | null }`
- `HorarioSemanal { dias: DiaHorario[] /*siempre 7, orden 1..7*/; minutosSemana: number }`
- `HorarioVendedorFila { codigo: string; tipo: string; nombre: string; usaBase: boolean; minutosSemana: number }`
- `DiaAgenda { fecha: string; trabaja: boolean; entrada: string | null; salida: string | null; origen: 'ESPECIAL' | 'FERIADO' | 'VENDEDOR' | 'BASE' }`
- `Feriado { fecha: string; descripcion: string; origen: 'IMPORTADO' | 'MANUAL' }`
- `HorarioEspecial { codigo: string; tipo: string; fecha: string; trabaja: boolean; entrada: string | null; salida: string | null; motivo: string | null }`
- `JornadaFila`:
  - identificación: `codigo`, `tipo`, `nombre: string`, `fecha: string`;
  - programado: `trabajaProgramado: boolean`, `entradaProgramada`, `salidaProgramada: string | null`, `origenProgramado: string`;
  - registro: `inicio`, `termino`, `ultimaActividad: string | null` (ISO `yyyy-MM-ddTHH:mm:ss`), `origenTermino: 'BLOQUEO' | 'CIERRE_AUTOMATICO' | null`, `algunEventoSinSenal: boolean`;
  - cálculos: `minutosProgramados: number`, `minutosReales: number | null`.

### Formato y textos

- **Horas en pantalla y en el cuerpo de los PUT:** `HH:mm`. El `<input type="time">` ya entrega `HH:mm`; no se agregan segundos, porque el server rechaza `HH:mm:ss`.
- **Colación:** 60 min fijos. `minutosDia = (salida − entrada) − 60`, con mínimo 0, y 0 si no trabaja. Con el base: 504 por día y **2520 por semana**.
- **Formato de totales:** `formatearMinutos(2520) = "42 h 00 min"`, `formatearMinutos(504) = "8 h 24 min"`, `formatearMinutos(0) = "0 h 00 min"`, `formatearMinutos(null) = "—"`.
- **Límite semanal:** 42 h (2520 min). Por encima se muestra un aviso, `"Supera las 42 horas semanales."` (clase `text-warning`). No bloquea el guardado.
- **Validación en la web:** si `trabaja = true`, entrada y salida son obligatorias y `salida − entrada > 60 min`. Mensaje: `"La hora de salida debe ser al menos 1 hora posterior a la de entrada."`, el mismo del server. Un día inválido deshabilita "Guardar". Si el server responde 400 igualmente, se muestra su `message` en un toast.
- **Nombres de días:** `['Lunes','Martes','Miércoles','Jueves','Viernes','Sábado','Domingo']`, índice `diaSemana − 1`.
- **Fechas en pantalla:** `dd-MM-yyyy`.
- **Textos de origen:**

| Valor | Texto |
|---|---|
| `BASE` | "Horario base" |
| `VENDEDOR` | "Horario del vendedor" |
| `FERIADO` | "Feriado" |
| `ESPECIAL` | "Horario especial" |
| `BLOQUEO` | "Bloqueo de la app" |
| `CIERRE_AUTOMATICO` | "Cierre automático" |
| `IMPORTADO` | "Importado" |
| `MANUAL` | "Manual" |

- **Errores:** se muestran con `mostrarErrorToast` (`src/app/usuarios/toast.util.ts`), usando el `message` del server si viene y, si no, un texto propio.
- **Menú:**
  - ítem `{"path": "horarios", "title": "Horarios", "iconType": "feather", "icon": "clock"}` en `src/assets/data/routes.json`, justo después de `rutas-conduccion`;
  - `'horarios'` se agrega a la lista de rutas solo para admin en `sidebar.component.ts:105`.
- **Tests:** `npx ng test --watch=false --browsers=ChromeHeadless`, o con `--include=<spec>` para un archivo.
- **Build:** `ng build` escribe en el `static` de dipalza_server. **No correr `ng build` sin `--output-path`.** Para verificar la compilación: `npx ng build --output-path=/tmp/dipalza-web-build-check`.
- **Rama y PR:**
  - rama `feat/horario-jornada-vendedor`, creada desde `origin/main`;
  - PR contra `main`, título `feat: sección Horarios para administrar la jornada de los vendedores`.

## Review Focus

1. **Guardar un día con `<input type="time">` vacío:** al desmarcar "Trabaja", entrada y salida deben enviarse como `null`, no como `""`; si no, el server responde 400. Lo cubre `paraGuardar_noTrabaja_enviaHorasNull` (Task 2).
2. **Total semanal mientras se edita:** debe recalcularse en cada cambio y mostrar el aviso a partir de 2521 min, no en 2520. Lo cubren `aviso_2520_noMuestra` y `aviso_2521_muestra` (Task 2).
3. **"Volver al horario base" de un vendedor:** pide confirmación, llama al DELETE y la fila vuelve a "Horario base" con 2520. Lo cubre `volverABase_confirmado_recargaFila` (Task 3).
4. **Importar feriados con la API externa caída (502):** muestra el `message` del server y no rompe la lista. Lo cubre `importar_502_muestraMensajeServer` (Task 4).
5. **Jornada sin término o sin actividad:** muestra "Sin actividad" o "En curso / sin término" y "—" en horas reales, sin `NaN` ni `Invalid Date`. Lo cubren `estadoJornada_*` (Task 6).

---

### Task 0: Rama (manual)

- [ ] **Step 1: Avisar al usuario antes de cambiar de rama.** Su `ng serve` (puerto 4200) corre desde esta carpeta, que hoy está en `feat/quitar-producto-numerado`.
- [ ] **Step 2: Crear la rama.** Ejecutar `git fetch origin && git switch -c feat/horario-jornada-vendedor origin/main && git branch --unset-upstream`.
- [ ] **Step 3: Commitear este plan.** Mensaje: `docs: plan de la sección Horarios`.

### Task 1: Modelos, servicio y utilidades de formato

**Files:**
- Create: `src/app/horarios/models/horarios.models.ts`, con los tipos de Global Constraints
- Create: `src/app/horarios/horarios.service.ts`
- Create: `src/app/horarios/formato-horarios.ts`
- Test: `src/app/horarios/horarios.service.spec.ts` (`HttpTestingController`, como `meta.service.spec.ts`)
- Test: `src/app/horarios/formato-horarios.spec.ts`

**Interfaces:**
- Produces `HorariosService`, `@Injectable({ providedIn: 'root' })`, con un método por endpoint de la tabla:
  - `obtenerBase(): Observable<HorarioSemanal>`
  - `guardarBase(h: HorarioSemanal): Observable<HorarioSemanal>`
  - `listarVendedores(): Observable<HorarioVendedorFila[]>`
  - `obtenerVendedor(codigo: string, tipo: string): Observable<HorarioSemanal>`
  - `guardarVendedor(codigo: string, tipo: string, h: HorarioSemanal): Observable<HorarioSemanal>`
  - `volverABase(codigo: string, tipo: string): Observable<void>`
  - `agenda(codigo: string, tipo: string, desde: string, dias: number): Observable<DiaAgenda[]>`
  - `listarFeriados(anio: number): Observable<Feriado[]>`
  - `guardarFeriado(fecha: string, descripcion: string): Observable<Feriado>`
  - `quitarFeriado(fecha: string): Observable<void>`
  - `importarFeriados(anio: number): Observable<number>`, que mapea `agregados`
  - `listarEspeciales(desde: string, hasta: string, codigo?: string, tipo?: string): Observable<HorarioEspecial[]>`
  - `guardarEspecial(e: HorarioEspecial): Observable<HorarioEspecial>`
  - `quitarEspecial(codigo: string, tipo: string, fecha: string): Observable<void>`
  - `listarJornadas(desde: string, hasta: string, codigo?: string, tipo?: string): Observable<JornadaFila[]>`

  Los segmentos de ruta van con `encodeURIComponent`, y `codigo`/`tipo` solo se envían si vienen los dos.
- Produces en `formato-horarios.ts`:
  - `COLACION_MINUTOS = 60`
  - `LIMITE_SEMANAL_MINUTOS = 2520`
  - `NOMBRES_DIAS`
  - `minutosDia(d: DiaHorario): number`
  - `minutosSemana(dias: DiaHorario[]): number`
  - `tramoValido(d: DiaHorario): boolean`
  - `formatearMinutos(m: number | null): string`
  - `formatearFecha(iso: string | null): string`: `'2026-12-25'` → `'25-12-2026'`, y para un datetime toma la parte de la fecha
  - `formatearHora(isoDateTime: string | null): string`: `'2026-12-02T09:07:00'` → `'09:07'`, y null → `'—'`
  - `textoOrigen(valor: string | null): string`, según la tabla de Global Constraints

- [ ] **Step 1: Escribir los tests que fallan.**
  - Servicio: uno por método, que verifica URL, verbo y cuerpo. Además:
    - `listarEspeciales_sinTipo_noEnviaCodigo`;
    - `importarFeriados_mapeaAgregados`.
  - Formato:
    - `minutosDia_base_504`;
    - `minutosSemana_base_2520`;
    - `minutosDia_salidaAntesQueEntrada_0`;
    - `tramoValido_menosDeUnaHora_false`;
    - `tramoValido_noTrabaja_true`;
    - `formatearMinutos` con los 4 casos de Global Constraints;
    - `formatearFecha` y `formatearHora` con null;
    - `textoOrigen` con los 8 valores.
- [ ] **Step 2: Correr los tests y ver que fallan.** Comando: `npx ng test --watch=false --browsers=ChromeHeadless --include='src/app/horarios/**/*.spec.ts'`.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Correr los tests y verificar que pasan.** Mismo comando. Esperado: PASS.
- [ ] **Step 5: Commit.** Mensaje: `feat: servicio y formato de horarios`.

### Task 2: Editor de semana reutilizable

**Files:**
- Create: `src/app/horarios/semana-editor/semana-editor.component.{ts,html,scss}`
- Test: `src/app/horarios/semana-editor/semana-editor.component.spec.ts`

**Interfaces:**
- Consumes: el formato de Task 1.
- Produces `SemanaEditorComponent`, standalone, `selector: 'app-semana-editor'`:
  - `@Input() dias: DiaHorario[]`: se copia internamente y no se muta el input;
  - `@Input() guardando = false`;
  - `@Output() guardar = new EventEmitter<HorarioSemanal>()`.
- Grilla de 7 filas:
  - columnas: día, checkbox "Trabaja", `<input type="time">` de entrada y de salida (deshabilitados si no trabaja), horas del día (`formatearMinutos`);
  - pie: total semanal, y el aviso de Global Constraints si `> LIMITE_SEMANAL_MINUTOS`;
  - el mensaje de validación aparece bajo la fila inválida;
  - botón "Guardar", deshabilitado si hay un día inválido o si `guardando`.
- Métodos públicos testeables:
  - `totalMinutos(): number`
  - `superaLimite(): boolean`
  - `hayInvalidos(): boolean`
  - `paraGuardar(): HorarioSemanal`: los días que no trabajan llevan `entrada` y `salida` en null, y `minutosSemana` es el total
  - `cambiarTrabaja(i: number, valor: boolean)`: al marcar un día sin horas propone `09:00`–`18:24`

- [ ] **Step 1: Escribir los tests que fallan.**
  - `total_base_2520`
  - `aviso_2520_noMuestra`
  - `aviso_2521_muestra`: el viernes hasta las 18:25
  - `invalido_deshabilitaGuardar`
  - `paraGuardar_noTrabaja_enviaHorasNull`
  - `cambiarTrabaja_proponeHorarioBase`
  - `noMutaInput`
  - `guardar_emitePayload`
- [ ] **Step 2: Correr los tests y ver que fallan.** Comando: `npx ng test --watch=false --browsers=ChromeHeadless --include=src/app/horarios/semana-editor/semana-editor.component.spec.ts`.
- [ ] **Step 3: Implementar.** Usa `FormsModule` (`ngModel`) o eventos `(change)`, como prefiera el implementador; la grilla es tabla Bootstrap `table align-middle`.
- [ ] **Step 4: Correr los tests y verificar que pasan.** Mismo comando. Esperado: PASS.
- [ ] **Step 5: Commit.** Mensaje: `feat: editor semanal de horarios con total y aviso de 42 h`.

### Task 3: Página "Horarios" con pestañas, horario base y vendedores; ruta y menú

**Files:**
- Create: `src/app/horarios/horarios.component.{ts,html,scss}`, el contenedor con `NgbNav`. Las pestañas son "Horario base", "Vendedores", "Feriados", "Horarios especiales" y "Jornadas"; las tres últimas se completan en las Tasks 4 a 6, y en esta tarea pueden quedar con un `<p>` provisional.
- Create: `src/app/horarios/horario-base/horario-base.component.{ts,html}`
- Create: `src/app/horarios/horario-vendedores/horario-vendedores.component.{ts,html}`
- Modify: `src/app/app.routes.ts`, para agregar `{ path: 'horarios', canActivate: [AdminGuard], loadComponent: () => import('./horarios/horarios.component').then(m => m.HorariosComponent) }` después de `rutas-conduccion`
- Modify: `src/assets/data/routes.json` (ítem de Global Constraints)
- Modify: `src/app/layout/sidebar/sidebar.component.ts:105`, para agregar `'horarios'`
- Test: `horario-base.component.spec.ts`, `horario-vendedores.component.spec.ts` y `sidebar.component.spec.ts` (agregar el caso de no admin)

**Interfaces:**
- Consumes: `HorariosService` y `SemanaEditorComponent`.
- Encabezado: el mismo de `rutas-conduccion.component.html` (`breadcrumb`, título "Horarios").
- **Horario base:** carga con `obtenerBase()`, usa `<app-semana-editor>` y, al guardar, `guardarBase`. Si el guardado sale bien muestra un toast de éxito y refresca con la respuesta.
- **Vendedores:**
  - tabla con nombre, código/tipo, "Usa horario base" o "Horario propio", y total semanal (`formatearMinutos`), con un badge de aviso si supera el límite;
  - acción "Editar": muestra el editor del vendedor (`obtenerVendedor`) debajo de la tabla o en un `NgbModal`;
  - al guardar, `guardarVendedor` y actualización de la fila (`usaBase = false`, `minutosSemana` de la respuesta);
  - acción "Volver al horario base", visible solo si `!usaBase`: confirmación con Swal (`"¿Volver al horario base? Se borrará el horario propio de {nombre}."`), `volverABase` y recarga de la fila (`usaBase = true` y el total del base).

- [ ] **Step 1: Escribir los tests que fallan.**
  - `base_carga_yGuardaConRespuesta`
  - `base_errorGuardar_muestraMensajeServer`
  - `vendedores_listaConTotales`
  - `vendedores_editarYGuardar_actualizaFila`
  - `volverABase_confirmado_recargaFila`
  - `volverABase_cancelado_noLlama`
  - `sidebar_noAdmin_ocultaHorarios`
- [ ] **Step 2: Correr los tests y ver que fallan.** Comando: `npx ng test --watch=false --browsers=ChromeHeadless --include='src/app/horarios/**/*.spec.ts' --include=src/app/layout/sidebar/sidebar.component.spec.ts`.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Correr los tests y verificar que pasan.** Mismo comando, más la suite completa. Esperado: PASS.
- [ ] **Step 5: Commit.** Mensaje: `feat: sección Horarios con horario base y por vendedor`.

### Task 4: Pestaña Feriados

**Files:**
- Create: `src/app/horarios/feriados/feriados.component.{ts,html}`
- Modify: `horarios.component.html`, para conectar la pestaña
- Test: `feriados.component.spec.ts`

**Interfaces:**
- Selector de año: año actual, ±1 y siguiente.
- Tabla: fecha (`formatearFecha`), día de la semana, descripción, origen (`textoOrigen`) y acción "Quitar".
- Formulario "Agregar feriado": fecha y descripción (obligatoria, máximo 80) → `guardarFeriado`.
- Botón "Importar feriados de {año}" → `importarFeriados(anio)`:
  - con `agregados > 0`: toast de éxito `"Se agregaron {n} feriados."`;
  - con 0: toast de aviso `"No había feriados nuevos para {año}."`;
  - en ambos casos se recarga la lista.
- **Quitar:** confirmación con Swal. El texto aclara que **la importación no volverá a agregarlo**: `"¿Quitar el feriado del {dd-MM-yyyy}? Los vendedores podrán trabajar ese día y la importación automática no lo volverá a agregar."`

- [ ] **Step 1: Escribir los tests que fallan.**
  - `lista_delAnioSeleccionado`
  - `cambiarAnio_recarga`
  - `agregar_sinDescripcion_noLlama`
  - `agregar_ok_recarga`
  - `importar_agregados_muestraCantidad`
  - `importar_cero_muestraAviso`
  - `importar_502_muestraMensajeServer`
  - `quitar_confirmado_llamaYRecarga`
- [ ] **Step 2: Correr los tests y ver que fallan.** Comando: `npx ng test --watch=false --browsers=ChromeHeadless --include=src/app/horarios/feriados/feriados.component.spec.ts`.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Correr los tests y verificar que pasan.** Mismo comando. Esperado: PASS.
- [ ] **Step 5: Commit.** Mensaje: `feat: administración e importación de feriados`.

### Task 5: Pestaña Horarios especiales

**Files:**
- Create: `src/app/horarios/especiales/especiales.component.{ts,html}`
- Modify: `horarios.component.html`
- Test: `especiales.component.spec.ts`

**Interfaces:**
- Filtros: rango de fechas, por defecto desde hoy hasta hoy + 30, y vendedor opcional (select con `listarVendedores()`; la opción "Todos" no envía código ni tipo).
- Tabla: fecha, vendedor (nombre, sacado de la lista de vendedores), "No trabaja" o `HH:mm–HH:mm`, motivo, y acciones "Editar" y "Quitar" (con confirmación).
- Formulario "Agregar / editar":
  - campos: vendedor (obligatorio), fecha (obligatoria), checkbox "Trabaja", entrada y salida (con la validación `tramoValido`), y motivo opcional (máximo 120);
  - "Guardar" → `guardarEspecial`;
  - al editar, vendedor y fecha quedan fijos, porque forman la clave.
- Texto de ayuda: `"Un horario especial reemplaza el horario normal del vendedor solo en esa fecha, incluso si es feriado."`

- [ ] **Step 1: Escribir los tests que fallan.**
  - `lista_rangoPorDefecto30Dias`
  - `filtroVendedor_enviaCodigoYTipo`
  - `filtroTodos_noEnviaCodigo`
  - `guardar_tramoInvalido_noLlama`
  - `guardar_noTrabaja_enviaHorasNull`
  - `editar_bloqueaVendedorYFecha`
  - `quitar_confirmado_llamaYRecarga`
- [ ] **Step 2: Correr los tests y ver que fallan.** Comando: `npx ng test --watch=false --browsers=ChromeHeadless --include=src/app/horarios/especiales/especiales.component.spec.ts`.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Correr los tests y verificar que pasan.** Mismo comando. Esperado: PASS.
- [ ] **Step 5: Commit.** Mensaje: `feat: horarios especiales por vendedor y fecha`.

### Task 6: Pestaña Jornadas

**Files:**
- Create: `src/app/horarios/jornadas/jornadas.component.{ts,html}`
- Modify: `horarios.component.html`
- Test: `jornadas.component.spec.ts`

**Interfaces:**
- **Filtros:**
  - rango de fechas, por defecto los últimos 7 días hasta hoy;
  - validación en la web: máximo 62 días y desde ≤ hasta, con el mensaje `"El rango debe ser de 1 a 62 días."` y la consulta bloqueada;
  - vendedor opcional.
- **Columnas:**
  - fecha;
  - vendedor;
  - programado: `HH:mm–HH:mm` o "No trabajaba" + `textoOrigen(origenProgramado)` en texto chico;
  - entrada: `formatearHora(inicio)`;
  - salida: `formatearHora(termino)` + `textoOrigen(origenTermino)` en texto chico;
  - última actividad;
  - horas programadas: `formatearMinutos(minutosProgramados)`;
  - horas reales: `formatearMinutos(minutosReales)`;
  - un ícono si `algunEventoSinSenal`, con `title="Algún registro llegó sin señal y se envió después"`.
- `estadoJornada(fila): 'SIN_ACTIVIDAD' | 'EN_CURSO' | 'COMPLETA'`:
  - `SIN_ACTIVIDAD` si `inicio == null`: badge "Sin actividad";
  - `EN_CURSO` si hay inicio y `termino == null`: badge "En curso / sin término";
  - `COMPLETA` en otro caso.
- Diferencia visible: si `minutosReales < minutosProgramados − 30`, las horas reales van en `text-danger`. *Llamada del plan:* tolerancia de 30 min, solo visual.

- [ ] **Step 1: Escribir los tests que fallan.**
  - `rangoPorDefecto7Dias`
  - `rangoMayorA62_noConsultaYMuestraMensaje`
  - `estadoJornada_sinInicio_SIN_ACTIVIDAD`
  - `estadoJornada_sinTermino_EN_CURSO`
  - `estadoJornada_completa`
  - `fila_sinTermino_muestraGuionEnHorasReales`
  - `diferenciaMayorA30_marcaDanger`
- [ ] **Step 2: Correr los tests y ver que fallan.** Comando: `npx ng test --watch=false --browsers=ChromeHeadless --include=src/app/horarios/jornadas/jornadas.component.spec.ts`.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Correr los tests y verificar que pasan.** Mismo comando. Esperado: PASS.
- [ ] **Step 5: Commit.** Mensaje: `feat: tabla de jornadas registradas`.

### Task 7: Verificación completa y prueba manual (el PR espera al usuario)

- [ ] **Step 1: Suite y compilación.**
  - Ejecutar `npx ng test --watch=false --browsers=ChromeHeadless`. Esperado: todo en verde.
  - Ejecutar `npx ng build --output-path=/tmp/dipalza-web-build-check`. Esperado: compila sin errores.
- [ ] **Step 2: Prueba manual con `ng serve`** contra el server local de la rama `feat/horario-jornada-vendedor`, que corre contra el Postgres de pruebas, con un usuario admin.
  - **Horario base:** carga con 42 h; si se edita y se guarda, persiste al recargar.
  - **Vendedor:** con un horario propio de más de 42 h aparece el aviso; luego se vuelve al base.
  - **Feriados 2026:** 16 importados; un segundo "Importar" agrega 0; un feriado se quita y se vuelve a agregar.
  - **Horario especial:** se crea uno y se ve en la lista.
  - **Jornadas:** se ve la fila de prueba de jzamora del 2026-12-02 (497 min reales, 504 programados).
- [ ] **Step 3: Push y PR contra `main`, solo con la autorización del usuario.** La descripción incluye:
  - el orden de despliegue: server → release web → Sync Frontend → deploy;
  - el recordatorio de activar `dipalza.horario.restringir-login` solo después de cargar los horarios.
