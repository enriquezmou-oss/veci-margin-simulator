# Changelog

Todas las versiones notables del **VECI Commercial Margin & P×Q Simulator** se documentan aquí.
Formato: [Keep a Changelog](https://keepachangelog.com/es/1.0.0/) · Versionado: [Semantic Versioning](https://semver.org/lang/es/).

> **Sistema de versiones:** `var VERSION = "x.y.z"` en la primera línea de `veci-margin-simulator.js` es la única fuente de verdad. El constructor inyecta ese valor en el badge del Shell Bar automáticamente. Al publicar una nueva versión: (1) actualiza `VERSION` en el `.js`, (2) actualiza `"version"` en el `.json`, (3) añade entrada en este CHANGELOG, (4) `git commit -m "feat: vX.Y.Z — ..."` + `git push`.

---

## [3.7.5] — Diciembre 2026

### Mejorado

- **Forecast hasta 2050**: el horizonte de forecast se extiende hasta Diciembre de 2050 (300 meses proyectados).
- **Selectores por año**: los desplegables Desde/Hasta ahora muestran años (2024–2050) en lugar de meses individuales, mucho más manejable para horizontes largos.
- **Botón 10A** añadido (2024–2035) junto a 1A/3A/5A/Todo.
- **Todo** = rango completo 2024–2050.
- **Eje-X adaptativo**: etiquetas trimestrales (< 2 años), semestrales (2–5 años) o anuales (> 5 años).
- El botón activo se resalta en azul oscuro.

---



### Añadido

- **Forecast multi-horizonte**: botones **1A** (12m), **3A** (36m), **5A** (60m) en la barra de periodo del gráfico de Forecast & Planning.
- Horizonte por defecto: 1A. Cambiar a 3A o 5A recalcula el forecast con el nuevo horizonte y actualiza los selectores Desde/Hasta.
- `FCST_LABELS` ahora cubre 60 meses (Ene26–Dic30). Los selectores permiten navegar hasta Dic30.
- El área de confianza (bandas 80%/95%) y las líneas de algoritmos se extienden automáticamente al horizonte seleccionado.

---



### Corregido

- **Joule — creación de BU**: error `mix2 is not defined` al ejecutar "crea nueva bu". Variables `buId2` y `mix2` no se declaraban antes de usarlas.

---



### Mejorado

- **Panel de ayuda — Novedades v3.7**: sección destacada al abrir `?` con resumen de cambios de esta versión.
- **Panel de ayuda — Joule SAP BTP AI Core**: instrucciones paso a paso para configurar Client ID, Client Secret, Auth URL y Deployment ID. Aclaración de que las credenciales viven solo en memoria de sesión.
- **Joule — tabla de comandos**: nota añadida de que "pax" es opcional en la creación de BU.

---



### Corregido / Mejorado

- **Joule bienvenida**: el mensaje inicial ahora hace referencia a "SAP BTP AI Core" en lugar de "un modelo de IA real".
- **Joule ayuda**: el pie del panel `ayuda` ahora dice "Activa SAP AI Core (⚙)" en lugar de "Activa IA real (⚙)".
- **BU sin pax**: la palabra "pax" es ahora opcional en el comando de creación de BU ("crea BU Cruceros 40 1200" funciona igual que "crea BU Cruceros 40 pax 1200").
- **Auth URL requerido**: el panel ⚙ valida que el Auth URL esté relleno antes de activar la IA SAP.

---

## [3.7.0] — Diciembre 2026

### Cambios importantes

#### Joule IA — Migración a SAP BTP AI Core
- **Reemplazados** los proveedores externos (NVIDIA NIM, Groq, OpenRouter) por **SAP BTP AI Core** como único backend de IA.
- Nuevo panel de configuración ⚙: campos **Client ID**, **Client Secret**, **Auth URL** y **Deployment ID** (credenciales de SAP BTP).
- Flujo **OAuth2 client_credentials**: el widget obtiene un token de acceso automáticamente y lo reutiliza mientras no expire (caché en memoria).
- El token nunca se persiste — se descarta al recargar la página.
- **Sin bloqueo de SAC**: se elimina el filtro que impedía llamadas LLM desde iframes. SAP AI Core funciona desde el mismo ecosistema SAP y no tiene restricciones de CORS desde SAC.
- Badge cambia a **"IA SAP"** cuando el asistente está activo.

#### Joule — Creación de BUs mejorada
- **Fix preposición en nombre**: "crea una bu de cruceros 40 pax 1200" ahora crea la BU con nombre **"cruceros"** (no "de cruceros"). Se eliminan artículos y preposiciones iniciales (`de`, `del`, `la`, `el`, `los`, `las`, `un`, `una`).

---

## [3.6.5] — Diciembre 2026

### Corregido

#### Joule — Guards de creación de elementos
- **Bug crítico:** los handlers de consulta `pax`, `ttv`, `mc i`, y `variables` interceptaban los comandos de creación (`crea una bu de cruceros 40 pax 1240`) porque la palabra `pax` aparece en el comando. Ahora todos los query-handlers incluyen la condición `&& !/crea|nueva|añade/` para ceder paso a las regexes de creación.

#### Joule IA — Modelos Groq actualizados
- **Eliminado** `llama3-8b-8192` (descomisionado por Groq, error 400) del selector de modelos.
- **Eliminado** `mixtral-8x7b-32768` (deprecado).
- **`llama-3.3-70b-versatile`** es ahora el primer modelo (default) para Groq — el más estable y recomendado.
- **Nuevo handler de error 400:** cuando el modelo ha sido descomisionado, Joule sugiere directamente `llama-3.3-70b-versatile` o `gemma2-9b-it`.
- **Sugerencia del 404 actualizada:** ya no incluye el modelo deprecado `llama3-8b-8192`.

---

## [3.6.1–3.6.4] — Diciembre 2026

### Mejorado

#### Joule — Creación de elementos más robusta
- **Nuevo comando:** `Añade variable [nombre] [valor] ke` / `[X]% ttv|vn|mci` — crea Variables del Modelo directamente desde Joule sin abrir el panel.
- **Regex de campaña** refactorizado: acepta separador espacio o guion entre meses (`mar-abr` / `mar abr`), porcentaje sin signo para valores positivos, nombre de campaña con artículos/preposiciones (`Crea una campaña de Semana Santa mar-abr +15%`).
- **Regex de BU** mejorado: acepta nombres con comas y formato `[nombre], [N] pax, [ASP]`, nombres sin comillas ni prefijos opcionales.
- **Regex de objetivo** mejorado: acepta decimales con coma (`5.000` / `5000`).
- **Near-miss detection:** cuando el mensaje contiene palabras clave (`campaña`, `bu`, `variable`, `objetivo`, `escenario`) pero no casa con el patrón, Joule devuelve el formato correcto con ejemplos concretos en lugar del mensaje genérico de no-entendido.
- **Texto de `ayuda`** reestructurado en 4 secciones (Consultas / Parámetros / Escenarios / Crear elementos) con sintaxis exacta.
- **Help overlay:** nueva sección de referencia de comandos Joule con tabla de comandos exactos y qué hace cada uno.
- Mensaje de fallback más directo: remite a `ayuda` y a la opción de IA real.

---

## [3.6.0] — Diciembre 2026

### Añadido

#### Joule IA Real — Integración con LLMs gratuitos
- Nuevo botón **⚙** en la cabecera del panel Joule para configurar el modelo de IA.
- **Proveedores soportados:** NVIDIA NIM (gratuito), Groq (gratuito, muy rápido), OpenRouter (modelos gratis).
- Selector de modelo configurable — el sistema sugiere el modelo por defecto para cada proveedor:
  - NVIDIA: `meta/llama-3.1-8b-instruct`
  - Groq: `llama-3.1-8b-instant`
  - OpenRouter: `meta-llama/llama-3.1-8b-instruct:free`
- La API Key se guarda **solo en memoria de sesión** — no persiste en localStorage ni sale del navegador.
- Badge de estado en la cabecera de Joule: `Base` (sin IA) / `IA activa` (con LLM configurado).
- **Modo híbrido:** cuando IA está activa, las consultas que no encajan con ningún patrón de acción se envían al LLM con contexto completo del simulador (TTV, MC I, BUs, variables, escenarios, parámetros). Los comandos de acción (guardar escenario, cambiar inflación, crear BU…) siguen funcionando vía regex.
- Prompt de sistema que incluye el estado actual del simulador para respuestas contextuales.
- Manejo de errores: 401 (key inválida), 429 (rate limit), errores de red/CORS.

---

## [3.5.0] — Diciembre 2026

### Añadido

#### Variables Adicionales del Modelo
- Nueva sección **Variables del Modelo** entre los parámetros globales y los objetivos.
- El usuario puede añadir cualquier número de costes o ingresos personalizados: gastos de marketing, overhead, rappeles de proveedores, fees de plataforma, etc.
- Cada variable tiene: nombre libre, tipo de base de cálculo, valor numérico y toggle activo/inactivo.
- **Tipos disponibles:** Coste fijo (k€), % sobre TTV, % sobre Venta Neta, % sobre MC I base, Ingreso fijo (k€).
- El valor de cada variable se puede editar directamente en la fila (campo numérico inline); el impacto se recalcula en tiempo real al confirmar el cambio (blur/Enter).
- **Cascada extendida:** cuando hay variables activas, el waterfall muestra barras adicionales — MC I Base → [barras por variable] → MC I Final — y el ancho de barra se ajusta automáticamente.
- **KPI strip:** cuando hay variables activas, el tile MC I muestra el valor ajustado y en el sub-texto aparece el MC I base para comparación.
- **Escenarios:** el estado de las variables se guarda y restaura en cada snapshot; compatible con el botón "Actualizar snapshot".
- **Joule:** `"variables del modelo"` lista las variables activas con su impacto calculado.

---

## [3.4.0] — Diciembre 2026

### Corregido / Limpieza

#### 1. Bugs corregidos
- **Focus loss en Campañas:** el input "Nombre" de cada campaña re-renderizaba el panel en cada pulsación de tecla, perdiendo el foco. Corregido: el nombre se actualiza en el modelo al escribir y el panel se re-renderiza solo al perder el foco (`blur`).
- **Banner de edición persistente tras Restaurar Base:** al pulsar "Restaurar Base" el banner amarillo de "Editando escenario" seguía visible. Corregido: `_editingScenId` se limpia en el handler de reset.
- **Texto de ayuda obsoleto:** la sección "KPIs y comparativa" de la guía describía el selector "Comparar KPIs con:" eliminado en v3.2.0. Actualizado para describir la nueva tabla comparativa multi-escenario.

#### 2. CSS muerto eliminado
- Clases `.scen-chips`, `.scen-chip`, `.scen-chip button`, `.sc-load`, `.sc-del` (antiguo sistema de chips, sustituido por tabla en v3.2.0).
- Regla `.data-table tr.row-current td` (clase nunca asignada en el HTML actual).
- Clases `.zoom-row`, `.btn-zoom`, `.btn-zoom.active` (antigua barra de presets de zoom, sustituida por selectores Desde/Hasta en v3.1.0).
- Clases `.kpi-compare-bar`, `.kpi-delta`, `.kpi-delta.pos`, `.kpi-delta.neg` (antiguo comparador de KPI individual, sustituido por tabla multi-escenario en v3.2.0).
- Clases `.campaign-slot`, `.campaign-slot select/input` (antiguo layout de campaña, sustituido por `.campaign-card` en v3.2.0).

#### 3. Estado muerto eliminado
- Variable `_compareScenId` del constructor (nunca se leía ni actualizaba desde v3.2.0).

---

## [3.3.0] — Diciembre 2026

### Añadido

#### 1. Joule — Asistente IA integrado
- Botón ◆ **Joule** en el Shell Bar (gradiente violeta → cyan) abre un panel de chat flotante.
- Saludo de bienvenida automático al abrir el panel.

#### Consultas que responde
- `"Resumen"` — TTV, Venta Neta, MC I, Pax, mejor BU y nº de escenarios guardados.
- `"¿Cuál es el MC I / TTV / Pax?"` — valor actual del KPI solicitado.
- `"¿Cuál es la mejor BU?"` — ranking de BUs por MC I con porcentaje de aportación.
- `"Lista los escenarios"` — nombre y MC I de cada escenario guardado.
- `"¿Cuál es el forecast?"` — algoritmo activo y contexto del cálculo.

#### Acciones que ejecuta directamente
- `"Guarda escenario como Plan B"` — snapshot del estado actual.
- `"Carga el escenario Budget Base"` — recarga sliders al escenario encontrado por nombre.
- `"Inflación al 3%"` / `"Comisión al 4%"` / `"Pass-through al 60%"` — actualiza parámetros globales al instante.
- `"Crea una BU llamada MICE con 30 pax y 1200€"` — añade nueva BU al grid.
- `"Crea campaña Semana Santa mar-abr +20%"` — nuevo slot de campaña con rango de meses y % variación.
- `"Añade objetivo MC I 5000"` — nueva tarjeta de objetivo con semáforo.
- `"Ayuda"` — lista todos los comandos disponibles.

---

## [3.2.0] — Diciembre 2026

### Añadido

#### 1. Descripciones contextuales en cada sección
- Párrafo explicativo bajo el título de cada sección del widget (`.section-desc`), detallando su propósito y cómo utilizarla.

#### 2. Gestor de Escenarios rediseñado — tabla interactiva
- Los escenarios se muestran en una tabla clara con columnas TTV, Venta Neta, MC I, %Mg, Pax, ΔMC I.
- Clic en cualquier fila → carga el escenario en los sliders y activa modo edición (banner amarillo con botón "Descartar").
- Botones ⬆ (actualizar snapshot) y ✏ (renombrar) por fila; fila resaltada en amarillo durante edición.
- Eliminado el antiguo sistema de chips, sustituido por la tabla con acciones inline.

#### 3. Comparativa KPI vs todos los escenarios
- Nueva sección "Comparativa vs todos los escenarios" (`.kpi-allcmp`) con tabla de deltas absolutos y porcentuales.
- Elimina el antiguo selector "Comparar KPIs con:" en favor de mostrar todos los escenarios simultáneamente.

#### 4. Campañas y Eventos Especiales rediseñados
- Cada campaña tiene: nombre libre, mes inicio, mes fin, variable (TTV / Pax / ASP) y % de variación.
- El ajuste se aplica a todos los meses del rango (monthStart → monthEnd) en lugar de un único mes.
- Layout en tarjetas (`.campaign-card`) con formulario en cuadrícula 2 columnas, legible y sin ambigüedad.

#### 5. Modo Experto con descripciones de parámetros
- Parámetros agrupados en dos bloques: Holt-Winters Multiplicativo y Damped Holt.
- Cada parámetro (α, β, γ, φ) lleva título de grupo (h4), descripción funcional (`.expert-param-desc`) y rango recomendado.
- El botón Auto-calibrar incluye descripción del proceso (48 combinaciones, backtesting 6m, minimiza MAPE).

---

## [3.1.0] — Diciembre 2026

### Añadido

#### 1. Corrección Logo SAP
- Logo redibujado usando `<text>SAP</text>` vectorial — ya no muestra "SPA" al renderizarse.

#### 2. Objetivos Comerciales con semáforo
- Nueva sección con tarjetas de objetivo: nombre libre, métrica (MC I / TTV / Pax), valor objetivo.
- Semáforo automático: verde ≥ 90% cumplimiento, ámbar 70-90%, rojo < 70%.
- Botón `+ Nuevo objetivo` con formulario inline; botón `×` para eliminar cada objetivo.

#### 3. Edición de Escenarios (actualizar y renombrar)
- Botón **⬆** en cada chip de escenario: sobreescribe el snapshot con el estado actual sin cambiar el nombre.
- Botón **✏** en cada chip: abre formulario inline para renombrar sin tocar los datos guardados.

#### 4. KPIs con comparativa por escenario
- Selector "Comparar KPIs con:" encima del strip de KPIs.
- Cada tarjeta KPI muestra delta absoluto y porcentual vs el escenario seleccionado (verde si positivo, rojo si negativo).

#### 5. Navegación temporal dinámica en Forecast
- Los presets de zoom (Todo 36m / Hist. 24m / …) reemplazados por dos desplegables Desde/Hasta.
- Opciones pobladas dinámicamente desde `ALL_LABELS` (36 etiquetas reales: Ene24–Dic26).

#### 6. Guía de usuario (Help overlay)
- Botón `?` en el Shell Bar abre modal de pantalla completa con documentación de cada sección del widget en español.
- Cierre con botón `× Cerrar` o clic fuera del panel.

#### 7. Gráfico Forecast mejorado
- Líneas históricas y de forecast ahora usan curvas Bézier cúbicas suaves (Catmull-Rom via `mkBezier`).
- Área de relleno con gradiente lineal bajo la curva del mejor algoritmo.
- Glow (halo) sobre la línea del mejor ajuste.
- Resto de algoritmos activos mostrados en línea discontinua simultáneamente.

#### 8. Corrección getBuIds / getScenarioNames
- Ambos métodos devuelven ahora `JSON.stringify(array)` como documentaba el README (bug: devolvían array crudo).



### ID/Tag completamente nuevos (rompe caché SAC)

- **Widget ID:** `com.veci.margin.simulator.v3` (nuevo, sin relación con versiones anteriores)
- **Custom Element Tag:** `com-veci-margin-simulator-v3`
- Elimina todos los conflictos de sufijo `_N.x` que SAC añade internamente

### Añadido

#### 1. Gestor y Comparador de Escenarios
- Crea escenarios con nombre libre y guarda snapshot completo (props + canales + BUs + totales).
- Cárgalos en los sliders con un clic, elimínalos con ×.
- Tabla comparativa en tiempo real: TTV, Venta Neta, MC I, % Margen, Pax, ΔMC I vs Base.
- Escenario "Budget Base" se guarda automáticamente al inicializar.

#### 2. Canales Dinámicos (Multicanal)
- Catálogo de canales: Oficina Física, Web / App, XML / B2B con Take-Rate editable por canal.
- Botón **+ Nuevo Canal**: añade canales personalizados con nombre y Take-Rate.
- Cada BU dispone de sliders de mix de canales con auto-normalización al 100% y barra visual de reparto por color.
- Eliminar canales no-core con botón ×.

#### 3. Nuevas Unidades de Negocio
- Botón **+ Nueva BU**: formulario inline con nombre, Pax base y ASP.
- Mix de canales inicial distribuido automáticamente.
- Checkbox para activar/desactivar cada BU (impacto inmediato en todos los KPIs).
- Eliminar BUs no-core con botón ×.

#### 4. PVM Bridge Ampliado
- Selector para comparar el escenario Actual contra cualquier escenario guardado (no solo el primero).
- Descomposición extendida: Efecto Volumen, Efecto Precio, Efecto Mix de Canales, **Efecto Nuevas BUs**, Efecto COGS/Comisiones.
- El total de los 5 efectos = ΔMC I exacto.

#### 5. Nuevos métodos SAC Scripting
- `getBuIds()` → array de IDs de BUs activas como JSON string.
- `getScenarioNames()` → array de nombres de escenarios guardados como JSON string.

#### 6. Todo lo de v2.0.0 intacto
- Waterfall TTV → MC I, Goal Seek, 5 algoritmos de Forecast, Backtesting 6m, Descomposición estacional/tendencia, Calendar Overrides, Modo Experto, Auto-calibración HW.

---

## [2.0.0] — Diciembre 2026

### Añadido

#### 1. Descomposición Precio–Volumen–Mix (PVM Bridge SVG)
- Mini-waterfall SVG de 4 efectos: Efecto Volumen, Precio, Mix de Canal, COGS.
- Visible automáticamente bajo el Waterfall cuando hay Escenario A guardado.

#### 2. Cinco algoritmos de Forecast nativos JS
- Holt-Winters Multiplicativo, Damped Holt, OLS Estacional, WMA Estacional, Ensemble.

#### 3. Backtesting Automático con Holdout 6 meses
- MAPE, RMSE, Sesgo. Insignia ★ Mejor Ajuste. Botón "Aplicar".

#### 4. Gráfico de Forecast interactivo SVG (36 puntos)
- 24m histórico + 12m forecast. Bandas confianza, zoom 4 presets.

#### 5. Suavizado de Atípicos, Descomposición Serie Temporal.

#### 6. Calendar Overrides — Semana Santa Móvil + 4 slots campaña.

#### 7. Goal Seek Comercial — búsqueda binaria 60 iteraciones.

#### 8. Modo Experto — sliders α/β/γ/φ, MAPE live, Auto-calibración 48 combinaciones.

#### 9. Nuevos métodos SAC: `getForecastTotal12m`, `getBestAlgorithm`, `getBestMAPE`, `getSeasonalIndex`.

---

## [1.0.1] — Diciembre 2026

### Corregido

- Bug Toast (position:fixed → position:absolute en Shadow DOM).
- Badge de versión desconectado de VERSION.
- Escenario B ignorado en PVM Bridge.
- Waterfall recortaba valores negativos de MC I.

---

## [1.0.0] — Diciembre 2026

### Añadido

- 4 BUs con sliders de Pax, ASP y Mix Digital.
- Parámetros globales: inflación, pass-through, comisión variable.
- KPIs ejecutivos: TTV Bruto, Venta Neta, MC I, Pasajeros.
- Cascada Waterfall SVG.
- Comparativa escenarios A/B con ΔMC I.
- Integración SAC: eventos onChange/onSyncToSac, métodos scripting, propiedades SAC Builder.
- SAP Fiori Shell Bar con logo vectorial, gradiente azul/teal, badge de versión. Shadow DOM sin dependencias.

---

[3.0.0]: https://github.com/enriquezmou-oss/veci-margin-simulator/compare/v2.0.0...v3.0.0
[2.0.0]: https://github.com/enriquezmou-oss/veci-margin-simulator/compare/v1.0.1...v2.0.0
[1.0.1]: https://github.com/enriquezmou-oss/veci-margin-simulator/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/enriquezmou-oss/veci-margin-simulator/releases/tag/v1.0.0
