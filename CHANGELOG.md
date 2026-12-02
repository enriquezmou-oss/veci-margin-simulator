# Changelog

Todas las versiones notables del **VECI Commercial Margin & P×Q Simulator** se documentan aquí.
Formato: [Keep a Changelog](https://keepachangelog.com/es/1.0.0/) · Versionado: [Semantic Versioning](https://semver.org/lang/es/).

> **Sistema de versiones:** `var VERSION = "x.y.z"` en la primera línea de `veci-margin-simulator.js` es la única fuente de verdad. El constructor inyecta ese valor en el badge del Shell Bar automáticamente. Al publicar una nueva versión: (1) actualiza `VERSION` en el `.js`, (2) actualiza `"version"` en el `.json`, (3) añade entrada en este CHANGELOG, (4) `git commit -m "feat: vX.Y.Z — ..."` + `git push`.

---

## [1.0.1] — Diciembre 2026

### Corregido

- **Bug 1 (Crítico — Toast SAC):** `position:fixed` en `.toast` hacía que el mensaje apareciera en la esquina de la pantalla completa del navegador al estar el widget embebido en un iframe de SAC, en lugar de dentro del propio widget. Cambiado a `position:absolute` (el host ya tiene `position:relative`).
- **Bug 2 (Importante — Badge de versión):** El badge `v1.0.0` estaba hardcodeado en el template HTML, desconectado de la constante `VERSION`. Ahora el constructor ejecuta `querySelector('.sap-version-badge').textContent = "v" + VERSION` para que cualquier bump de versión actualice el badge automáticamente.
- **Bug 3 (Importante — Escenario B ignorado):** El Escenario B se guardaba correctamente pero la comparativa en el waterfall siempre mostraba "vs Escenario A". Ahora compara contra el último escenario guardado (B tiene prioridad sobre A) y el label indica correctamente cuál es la referencia.
- **Bug 4 (Financiero — Waterfall negativo):** `yP()` usaba `Math.max(0, v)` que recortaba valores negativos de MC I, mostrando una barra de altura 0 en lugar del verdadero valor negativo. Reemplazado por una escala relativa `(v − minV) / rangeV` que cubre todo el rango incluyendo valores bajo cero, con línea de referencia roja discontinua en el eje cero cuando el margen es negativo.

---

## [1.0.0] — Diciembre 2026

### Añadido

#### Simulador comercial P×Q
- **4 Unidades de Negocio** con sliders independientes: BU1 Vacacional & Red Oficinas, BU2 Viajes Corporativos, BU3 Tour Operadores, BU4 Banco de Camas (XML/B2B).
- **Slider de Volumen**: pasajeros / room-nights en miles por BU (rango 10 k – 300 k).
- **Slider de Tarifa Media (ASP)**: precio medio del paquete o reserva en € por BU.
- **Slider de Mix Canal Digital**: % Web/App/XML vs Oficina Física; ajusta automáticamente el margen unitario ponderado.

#### Parámetros globales de mercado
- **Inflación Proveedores (COGS %)**: simula subidas de tarifas aéreas/hoteleras (rango −15% a +30%).
- **Traspaso a Tarifa (Pass-Through %)**: porcentaje de la subida COGS que se repercute al cliente final.
- **Comisión Variable Ventas**: tasa sobre TTV (rango 0% a 15%).

#### KPIs ejecutivos en tiempo real
- TTV Bruto Anual, Venta Neta con Take-Rate Bruto, MC I con % Neto/TTV, Pasajeros con tarifa media ponderada.

#### Cascada Waterfall SVG
- Diagrama de cascada nativo: TTV Bruto → Coste Proveedores → Venta Neta → Comisiones → MC I.

#### Comparativa de escenarios
- Slots A y B para guardar instantáneas del portfolio y comparar delta de MC I.

#### Integración SAC
- Evento `onChange`, evento `onSyncToSac`, métodos scripting, propiedades SAC Builder.

#### Diseño SAP Fiori
- Shell Bar con logo vectorial SAP, gradiente azul/teal VECI, badge de versión. Shadow DOM sin dependencias.

---

## Roadmap

### [2.0.0] — Q1 2027 (Planificado)

#### Algoritmos de Forecast nativos JS (5 algoritmos)
- **Holt-Winters Multiplicativo (Triple Suavizado Exponencial):** captura nivel + tendencia + estacionalidad (Semana Santa, Verano, Puente Diciembre). Algoritmo principal para turismo VECI.
- **Regresión Lineal + Estacionalidad (OLS Estacional):** recta de tendencia estructural con índices estacionales históricos por mes.
- **Tendencia Amortiguada (Damped Holt):** proyecta inercia reciente frenando progresivamente el crecimiento en meses lejanos para evitar previsiones irreales.
- **Media Móvil Ponderada Estacional (WMA):** enfoque conservador; mayor peso a los últimos meses cerrados frente al año anterior.
- **Ensemble (Consenso):** media ponderada automática de los algoritmos activos para reducir riesgo de error.

#### Backtesting Automático y Comparativa de Precisión
- Tabla comparativa por algoritmo: MAPE (%), RMSE (k€), Sesgo/Bias (%) y Forecast Total Anual (k€).
- Insignia ★ Mejor Ajuste al algoritmo con menor MAPE + botón "Aplicar al Simulador".
- Modo "Comparar todos": dibuja los 4 algoritmos simultáneamente con colores distintos sobre la curva.

#### Curva de Forecast interactiva (Actual + Forecast)
- Línea divisoria Actual | Forecast: histórico en línea continua, proyección en discontinua + bandas de confianza ±80% y ±95%.
- **Zoom por arrastre (Brush):** lupa sobre cualquier tramo + presets rápidos (Histórico / Próx. 6m / Próx. 12m / Todo 24m) + Reset Zoom + botón ⤢ pantalla completa.

#### Conexión Forecast ↔ Sliders comerciales
- Override de negocio sobre el forecast estadístico: mover sliders ajusta la proyección encima del algoritmo.
- Escenarios con nombre libre ("Forecast Holt-Winters", "Verano Agresivo", "Shock Aéreo") con sincronización a VECI_FIN_PNL.

#### Descomposición Precio–Volumen–Mix (PVM Bridge SVG)
- Mini-waterfall que descompone la variación de MC I frente al Escenario A en 4 efectos: Volumen (Δ Pax), Precio (Δ ASP), Mix de Canal y Proveedores (Δ COGS).

#### Marcadores de Eventos y Campañas Turísticas (Calendar Overrides)
- Interruptor Semana Santa móvil (marzo ↔ abril) para ver desplazamiento del pico de caja.
- Pines de campaña sobre la curva SVG: "Campaña Anticipada +10% Feb", "Black Friday +8% Nov", "Conflicto Aéreo -12% Jul". Ajustan el forecast de ese mes sin romper la serie estadística.

#### Limpieza de Atípicos Históricos (Outlier Smoothing)
- Toggle "Suavizar atípicos históricos": detecta meses anómalos (punto rojo en la curva) y permite imputar valor esperado para que no contaminen los índices estacionales de Holt-Winters.

#### Descomposición de la Serie Temporal
- Pestaña/mini-gráfica: Índice Estacional (12 barras, ej. Jul 1,45x / Ago 1,55x / Nov 0,65x) + Tendencia Desestacionalizada (línea limpia para ver si el negocio crece estructuralmente).

#### Buscador de Objetivo Inverso (Goal Seek Comercial)
- El directivo introduce un MC I objetivo anual (ej. 38.000 k€), elige la palanca (Volumen / ASP / Mix Digital) y el widget calcula la solución exacta, mueve los sliders de las 4 BUs y muestra cuánto hay que crecer.

#### Ajuste Fino de Hiperparámetros (Modo Experto colapsable)
- Panel oculto por defecto para equipos de Controlling: ajuste en vivo de α (nivel), β (tendencia), γ (estacionalidad) en Holt-Winters o φ (amortiguación) en Damped Holt, con MAPE actualizado en tiempo real.
- Botón "Auto-calibrar": búsqueda por rejilla (grid search) de la combinación de hiperparámetros con menor error.

---

### [1.1.0] — Q1 2027 (Planificado — paralelo a v2.0.0)
- Comparativa de escenarios ampliada: hasta 4 slots con nombre libre y tabla de deltas.
- Tooltip hover en la cascada Waterfall.
- Curvas estacionales por BU: distribución mensual del TTV para visualizar picos turísticos.

---

[1.0.1]: https://github.com/enriquezmou-oss/veci-margin-simulator/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/enriquezmou-oss/veci-margin-simulator/releases/tag/v1.0.0


Todas las versiones notables del **VECI Commercial Margin & P×Q Simulator** se documentan aquí.
Formato: [Keep a Changelog](https://keepachangelog.com/es/1.0.0/) · Versionado: [Semantic Versioning](https://semver.org/lang/es/).

---

## [1.0.0] — Diciembre 2026

### Añadido

#### Simulador comercial P×Q
- **4 Unidades de Negocio** con sliders independientes: BU1 Vacacional & Red Oficinas, BU2 Viajes Corporativos, BU3 Tour Operadores, BU4 Banco de Camas (XML/B2B).
- **Slider de Volumen**: pasajeros / room-nights en miles por BU (rango 10 k – 300 k).
- **Slider de Tarifa Media (ASP)**: precio medio del paquete o reserva en € por BU.
- **Slider de Mix Canal Digital**: % Web/App/XML vs Oficina Física; ajusta automáticamente el margen unitario ponderado (los canales digitales tienen mayor volumen pero menor comisión neta que la red de oficinas).

#### Parámetros globales de mercado
- **Inflación Proveedores (COGS %)**: simula subidas de tarifas aéreas/hoteleras (rango −15% a +30%).
- **Traspaso a Tarifa (Pass-Through %)**: porcentaje de la subida COGS que se repercute al cliente final.
- **Comisión Variable Ventas**: tasa sobre TTV (rango 0% a 15%).

#### KPIs ejecutivos en tiempo real
- **TTV Bruto Anual** en k€.
- **Venta Neta (Comisión Bruta)** con Take-Rate Bruto porcentual.
- **Margen de Contribución I (MC I)** con % Margen Neto / TTV.
- **Pasajeros / Reservas Totales** con Tarifa Media Ponderada.

#### Cascada Waterfall SVG
- **Diagrama de cascada** renderizado en SVG nativo: TTV Bruto → Coste Proveedores → Venta Neta → Comisiones Comerciales → Margen MC I.
- Escala dinámica adaptada al valor máximo del portfolio.
- Etiquetas de valor en cada barra con color por concepto.
- Grid de referencia horizontal con valores en M€.

#### Comparativa de escenarios
- **Slots A y B** para guardar instantáneas del portfolio y comparar delta de MC I en la cascada.
- Botón de restauración al escenario Budget Base.

#### Métricas por BU
- TTV Bruto, Margen MC I y % Margen/TTV de cada BU en tarjeta resumen.

#### Integración SAC
- **Evento `onChange`**: se dispara al mover cualquier slider comercial.
- **Evento `onSyncToSac`**: writeback de volumen y ASP al modelo `VECI_FIN_PNL`.
- **Métodos scripting**: `getBuVolume()`, `getBuAsp()`, `getBuMc1()`, `getTotalMc1()`.
- **Propiedades SAC Builder**: `cogsInflation`, `passThrough`, `commRate`.

#### Diseño
- Estética ejecutiva SAP con paleta azul marino/teal VECI.
- Logo SAP vectorial en la barra de cabecera.
- Shadow DOM — sin dependencias externas.
- Responsive a dos columnas (≥850px) / una columna (móvil).

---

## Roadmap

### [1.1.0] — Q1 2027 (Planificado)
- **Comparativa de escenarios ampliada**: hasta 4 slots con nombre libre y tabla de deltas.
- **Tooltip en la cascada Waterfall**: valor exacto y % al pasar el ratón sobre cada barra.
- **Curvas estacionales por BU**: distribución mensual del TTV para visualizar picos turísticos.

### [1.2.0] — Q2 2027 (Planificado)
- **Sensibilidad precio-demanda**: curva de elasticidad ASP vs Pax por BU con punto óptimo de MC I.
- **Mix de producto por BU**: desglose entre paquetes propios, vuelo + hotel suelto y solo alojamiento.
- **Writeback directo a `VECI_FIN_PNL`** vía Planning API de SAC.

### [2.0.0] — H2 2027 (Futuro)
- Integración con **veci-headcount-simulator** (plantilla & estacionalidad) para P&L completo.
- Benchmark sectorial de márgenes turísticos (IATA, UNWTO).
- Sugerencias de mix de canal óptimo mediante SAP AI Core.

---

[1.0.0]: https://github.com/enriquezmou-oss/veci-margin-simulator/releases/tag/v1.0.0
