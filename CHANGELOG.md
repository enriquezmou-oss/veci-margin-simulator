# Changelog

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
