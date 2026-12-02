# Changelog

Todas las versiones notables del **VECI Commercial Margin & P×Q Simulator** se documentan aquí.
Formato: [Keep a Changelog](https://keepachangelog.com/es/1.0.0/) · Versionado: [Semantic Versioning](https://semver.org/lang/es/).

> **Sistema de versiones:** `var VERSION = "x.y.z"` en la primera línea de `veci-margin-simulator.js` es la única fuente de verdad. El constructor inyecta ese valor en el badge del Shell Bar automáticamente. Al publicar una nueva versión: (1) actualiza `VERSION` en el `.js`, (2) actualiza `"version"` en el `.json`, (3) añade entrada en este CHANGELOG, (4) `git commit -m "feat: vX.Y.Z — ..."` + `git push`.

---

## [2.0.0] — Diciembre 2026

### Añadido

#### 1. Descomposición Precio–Volumen–Mix (PVM Bridge SVG)
- Mini-waterfall SVG de 4 efectos: **Efecto Volumen** (Δ Pax), **Efecto Precio** (Δ ASP), **Efecto Mix de Canal** (Δ margen digital/físico), **Efecto Proveedores/COGS**.
- Visible automáticamente bajo el Waterfall principal cuando hay Escenario A guardado.
- El total de los 4 efectos = ΔMC I (actual vs Escenario A). Barras verdes/rojas según signo.

#### 2. Cinco algoritmos de Forecast nativos JS
- **Holt-Winters Multiplicativo (Triple Suavizado):** captura nivel + tendencia + estacionalidad mensual. Principal para turismo VECI.
- **Damped Holt:** proyección con tendencia amortiguada (parámetro φ), evita sobreproyección en horizontes largos.
- **OLS Estacional:** regresión lineal sobre serie desestacionalizada + índices estacionales históricos.
- **WMA Estacional:** media ponderada de los últimos 6 meses desestacionalizados, mayor peso a meses recientes.
- **Ensemble:** media de los algoritmos activos para reducir riesgo de error individual.
- Selector de algoritmos con chips de colores: Holt-Winters (azul), Damped Holt (teal), OLS (ámbar), WMA (verde), Ensemble (morado).

#### 3. Backtesting Automático con Holdout 6 meses
- Tabla comparativa: MAPE (%), RMSE (k€), Sesgo/Bias (%), Forecast Total Anual (k€).
- Insignia **★ Mejor Ajuste** al algoritmo con menor MAPE.
- Botón "Aplicar" en cada fila para seleccionar ese algoritmo como principal activo.

#### 4. Gráfico de Forecast interactivo SVG (36 puntos)
- 24 meses históricos (Ene 2024 – Dic 2025) + 12 meses forecast (Ene 2026 – Dic 2026).
- Línea divisoria actu/fcst con etiquetas. Línea de actuals en azul marino continua.
- Líneas de forecast por algoritmo en colores corporativos, discontinuas.
- Bandas de confianza ±8%/±16% alrededor del mejor algoritmo (relleno semitransparente).
- Puntos rojos en meses atípicos (Nov 2024 — huelga proveedor) si no están suavizados.
- 4 botones de zoom: **Todo 36m** / **Histórico 24m** / **Próx. 6m** / **Forecast 12m**.
- Override de negocio: forecast escalado por TTV actual / TTV base histórico.

#### 5. Suavizado de Atípicos Históricos (Outlier Smoothing)
- Toggle "Suavizar Atípicos": detecta Nov 2024 (huelga proveedor, índice 10) y lo imputa como media de meses adyacentes para que no contamine los índices estacionales.

#### 6. Descomposición de la Serie Temporal
- **Mini-chart de Índices Estacionales:** 12 barras (Ene–Dic), azul si factor >1×, naranja si <1×. Labels "1,45x / 0,68x" etc.
- **Mini-chart de Tendencia Desestacionalizada:** serie desestacionalizada + recta OLS en verde para visualizar si el negocio crece estructuralmente.

#### 7. Marcadores de Eventos (Calendar Overrides) — panel colapsable
- Toggle Semana Santa Móvil: **Marzo ↔ Abril** (boost ×1.08 / descuento ×0.92 en el mes correspondiente).
- Hasta 4 slots de campaña con [selector de mes] + [% ajuste -30 a +30%] + botón ×. Se aplican sobre el forecast estadístico del mes elegido.

#### 8. Buscador de Objetivo Inverso (Goal Seek Comercial)
- Entrada: MC I anual objetivo en k€. Palancas: Volumen Pax / Tarifa Media ASP / Mix Digital.
- Búsqueda binaria (60 iteraciones) que encuentra el factor multiplicador exacto.
- Resultado: "Necesitas +18% en Volumen Pax → 652k pax / MC I: 38.012 k€".
- Botón **"Aplicar al Simulador"** que mueve los sliders reales a la solución encontrada.

#### 9. Ajuste de Hiperparámetros (Modo Experto) — panel colapsable
- Sliders HW: α (nivel 0,05–0,95), β (tendencia 0,05–0,50), γ (estacionalidad 0,05–0,95).
- Sliders DH: α, β, φ (amortiguación 0,50–0,99). MAPE actualizado en vivo al mover sliders.
- Botón **"Auto-calibrar HW"**: grid search 48 combinaciones (α×β×γ) → aplica la combinación con menor MAPE en backtest.

#### 10. Nuevos métodos SAC Scripting
- `getForecastTotal12m()` → TTV Bruto forecast anual ajustado por sliders (k€).
- `getBestAlgorithm()` → `"hw" | "dh" | "ols" | "wma" | "ens"` — algoritmo con menor MAPE.
- `getBestMAPE()` → MAPE% del mejor algoritmo en el backtest de 6 meses.
- `getSeasonalIndex(monthIdx)` → índice estacional del mes 0–11.

---

## [1.0.1] — Diciembre 2026

### Corregido

- **Bug 1 (Crítico — Toast SAC):** `position:fixed` en `.toast` hacía que el mensaje apareciera en la esquina de la pantalla completa del navegador al estar el widget embebido en un iframe de SAC. Cambiado a `position:absolute`.
- **Bug 2 (Importante — Badge de versión):** Badge hardcodeado desconectado de `VERSION`. Corregido: constructor ejecuta `querySelector('.sap-version-badge').textContent = "v" + VERSION`.
- **Bug 3 (Importante — Escenario B ignorado):** Comparativa siempre mostraba "vs Escenario A" aunque B estuviera guardado. Ahora B tiene prioridad sobre A.
- **Bug 4 (Financiero — Waterfall negativo):** `yP()` recortaba valores negativos de MC I a 0. Reemplazado por escala relativa con línea roja discontinua en el eje cero.

---

## [1.0.0] — Diciembre 2026

### Añadido

- 4 Unidades de Negocio con sliders: Vacacional, Empresas, Tour Operadores, Banco de Camas.
- Parámetros globales: inflación proveedores, pass-through, comisión variable.
- KPIs ejecutivos: TTV Bruto, Venta Neta, MC I, Pasajeros con tarifa ponderada.
- Cascada Waterfall SVG: TTV Bruto → Proveedores → Venta Neta → Comisiones → MC I.
- Comparativa de escenarios A y B con delta de MC I.
- Integración SAC: eventos `onChange` y `onSyncToSac`, métodos scripting, propiedades SAC Builder.
- SAP Fiori Shell Bar con logo vectorial, gradiente azul/teal VECI, badge de versión. Shadow DOM sin dependencias.

---

## Roadmap

### [1.1.0] — Q1 2027 (Planificado)
- Comparativa de escenarios ampliada: hasta 4 slots con nombre libre y tabla de deltas.
- Tooltip hover en la cascada Waterfall.
- Curvas estacionales por BU: distribución mensual del TTV para visualizar picos turísticos.

---

[2.0.0]: https://github.com/enriquezmou-oss/veci-margin-simulator/compare/v1.0.1...v2.0.0
[1.0.1]: https://github.com/enriquezmou-oss/veci-margin-simulator/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/enriquezmou-oss/veci-margin-simulator/releases/tag/v1.0.0
