# Changelog

Todas las versiones notables del **VECI Commercial Margin & P×Q Simulator** se documentan aquí.
Formato: [Keep a Changelog](https://keepachangelog.com/es/1.0.0/) · Versionado: [Semantic Versioning](https://semver.org/lang/es/).

> **Sistema de versiones:** `var VERSION = "x.y.z"` en la primera línea de `veci-margin-simulator.js` es la única fuente de verdad. El constructor inyecta ese valor en el badge del Shell Bar automáticamente. Al publicar una nueva versión: (1) actualiza `VERSION` en el `.js`, (2) actualiza `"version"` en el `.json`, (3) añade entrada en este CHANGELOG, (4) `git commit -m "feat: vX.Y.Z — ..."` + `git push`.

---

## [3.0.0] — Diciembre 2026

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
