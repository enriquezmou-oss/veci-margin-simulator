# VECI Commercial Margin & P×Q Simulator

**SAP Analytics Cloud Custom Widget — v3.6.1**

Simulador interactivo de rentabilidad comercial para Viajes El Corte Inglés (VECI), conectado al modelo `VECI_FIN_PNL` de SAP Analytics Cloud. Permite a directivos y controllers ajustar en tiempo real el volumen, tarifas y mix de canales de cada unidad de negocio, comparar múltiples escenarios y ver al instante su impacto en TTV Bruto, Venta Neta y Margen de Contribución I — más forecast predictivo con 5 algoritmos, PVM Bridge ampliado, Goal Seek, asistente Joule con IA real y variables personalizadas.

> **Cambio de ID en v3.0.0:** Widget ID y Custom Element Tag completamente nuevos para cortar de raíz los conflictos de caché SAC. Registrar como widget nuevo, **no actualizar** el anterior.

---

## Novedades v3.6.1

| Funcionalidad | Descripción |
|---|---|
| **Joule: Variables del Modelo** | Nuevo comando: `Añade variable Marketing 500 ke` / `Añade variable Rappel 2% ttv` — crea variables sin abrir el panel. |
| **Near-miss detection** | Si el comando casi coincide, Joule muestra el formato correcto con ejemplos en lugar del mensaje genérico. |
| **Regex mejorados** | Campaña acepta separador espacio/guion, nombre con artículos/preposiciones; BU acepta formatos con coma. |
| **Ayuda reestructurada** | 4 secciones (Consultas / Parámetros / Escenarios / Crear elementos) con sintaxis exacta. |
| **Help overlay** | Nueva tabla de referencia de comandos Joule con sintaxis exacta y descripción. |

## Novedades v3.6.0

| Funcionalidad | Descripción |
|---|---|
| **Joule IA Real** | Conecta Joule a cualquier LLM vía ⚙ — NVIDIA NIM, Groq u OpenRouter. |
| **Proveedores gratuitos** | NVIDIA `meta/llama-3.1-8b-instruct`, Groq `llama-3.1-8b-instant`, OpenRouter free tier. |
| **Contexto completo** | El LLM recibe TTV, MC I, BUs, variables del modelo, escenarios y parámetros globales. |
| **Modo híbrido** | Acciones (guardar escenario, cambiar inflación, crear BU) siguen vía regex; preguntas libres van al LLM. |
| **Seguridad** | La API Key se guarda solo en memoria de sesión, nunca en disco ni localStorage. |

## Novedades v3.5.0

| Funcionalidad | Descripción |
|---|---|
| **Variables del Modelo** | Nueva sección para añadir costes/ingresos personalizados: marketing, overhead, rappeles, fees… |
| **Tipos de variable** | Coste fijo (k€), % TTV, % Venta Neta, % MC I base, Ingreso fijo (k€). |
| **Cascada extendida** | Con variables activas el waterfall muestra MC I Base → barras de ajuste → MC I Final. |
| **KPI adaptado** | El tile MC I muestra el valor ajustado y el base cuando hay variables activas. |
| **Integración escenarios** | Las variables se guardan y restauran con cada snapshot de escenario. |
| **Joule** | `"variables del modelo"` lista las variables activas con su impacto. |

## Novedades v3.4.0

| Tipo | Detalle |
|---|---|
| **Bug: focus en campañas** | El nombre de campaña perdía el foco al escribir porque re-renderizaba en cada tecla. Corregido. |
| **Bug: banner de edición** | Restaurar Base no limpiaba el banner amarillo "Editando escenario". Corregido. |
| **Bug: ayuda obsoleta** | Texto de ayuda KPIs describía el selector v3.1 eliminado en v3.2. Actualizado. |
| **Limpieza CSS** | Eliminadas 13 clases CSS muertas de versiones anteriores (chips, zoom, kpi-delta, campaign-slot…). |
| **Limpieza JS** | Eliminado estado muerto `_compareScenId` del constructor. |



## Novedades v3.3.0

| Funcionalidad | Descripción |
|---|---|
| **◆ Joule — Asistente IA** | Panel de chat flotante en el Shell Bar. Responde consultas sobre KPIs, BUs, escenarios y forecast. |
| **8 comandos de escritura** | Guardar/cargar escenarios, ajustar parámetros globales, crear BUs, campañas y objetivos en lenguaje natural. |



## Novedades v3.2.0

| Funcionalidad | Descripción |
|---|---|
| **Descripciones contextuales** | Párrafo explicativo bajo el título de cada sección del widget. |
| **Gestor de Escenarios rediseñado** | Tabla interactiva: clic en fila carga el escenario y activa modo edición con banner amarillo. Botones ⬆/✏/✕ por fila. |
| **Comparativa KPI vs todos** | Tabla de deltas (absoluto + %) del estado actual vs todos los escenarios guardados simultáneamente. |
| **Campañas rediseñadas** | Cada campaña lleva nombre, mes inicio, mes fin, variable (TTV/Pax/ASP) y % de variación aplicado a todo el rango. |
| **Modo Experto descriptivo** | α/β/γ/φ agrupados por algoritmo con nombre, descripción funcional y rango recomendado de cada parámetro. |



| Funcionalidad | Descripción |
|---|---|
| **Gestor de Escenarios** | Crea, carga, elimina y compara escenarios con nombre libre. Tabla comparativa TTV / Venta Neta / MC I / % / Pax / ΔMC I |
| **Canales Dinámicos** | Edita Take-Rate de canales base y añade nuevos canales. Mix por BU con auto-normalización y barra visual |
| **Nuevas BUs** | Formulario inline para dar de alta BUs con Pax, ASP y mix de canales. Checkbox activar/desactivar |
| **PVM Bridge Ampliado** | Selector de escenario de referencia + desglose: Volumen, Precio, Mix Canal, Nuevas BUs, COGS |
| **getBuIds() / getScenarioNames()** | Nuevos métodos SAC Scripting para leer BUs activas y escenarios guardados |

---

## Instalación en SAP Analytics Cloud

1. Accede a **SAC → Customization → Custom Widgets**
2. Haz clic en **"+ Add Custom Widget"**
3. Sube el archivo `veci-margin-simulator.json`
4. El widget se sirve automáticamente desde GitHub Pages:
   ```
   https://enriquezmou-oss.github.io/veci-margin-simulator/veci-margin-simulator.js
   ```
5. Arrastra **"VECI Commercial Margin & PxQ Simulator v3"** a cualquier Story o Page de SAC

> **Si ya tenías una versión anterior registrada:** elimínala primero en Custom Widgets, borra el widget de todas las Stories donde esté, haz Ctrl+Shift+R, y luego sube el nuevo JSON.

---

## Propiedades configurables desde SAC Builder

| Propiedad | Tipo | Por defecto | Descripción |
|---|---|---|---|
| `cogsInflation` | number | 0 | Inflación de proveedores (0.05 = 5%) |
| `passThrough` | number | 0.5 | % subida COGS traspasada a tarifa (0.5 = 50%) |
| `commRate` | number | 0.035 | Comisión variable sobre TTV (0.035 = 3,5%) |

---

## Métodos SAC Scripting

```javascript
// P×Q y margen por BU
var volBU1  = MarginSimulatorV3_1.getBuVolume("BU1");   // → pasajeros totales
var aspBU2  = MarginSimulatorV3_1.getBuAsp("BU2");       // → tarifa media efectiva €
var mc1BU3  = MarginSimulatorV3_1.getBuMc1("BU3");       // → MC I de BU3 en k€
var mc1Tot  = MarginSimulatorV3_1.getTotalMc1();          // → MC I total portfolio k€

// BUs y escenarios (nuevo v3)
var buIds   = MarginSimulatorV3_1.getBuIds();             // → '["BU1","BU2","BU3","BU4"]'
var scenNms = MarginSimulatorV3_1.getScenarioNames();     // → '["Budget Base","Escenario 1"]'

// Forecast & Analytics
var fcst12m = MarginSimulatorV3_1.getForecastTotal12m(); // → TTV forecast 12m (k€)
var bestAlg = MarginSimulatorV3_1.getBestAlgorithm();    // → "hw"|"dh"|"ols"|"wma"|"ens"
var bestMpe = MarginSimulatorV3_1.getBestMAPE();         // → MAPE% del mejor algoritmo
var sfJul   = MarginSimulatorV3_1.getSeasonalIndex(6);  // → índice estacional Julio
```

---

## Eventos SAC

```javascript
MarginSimulatorV3_1.onChange = function() {
  var total = MarginSimulatorV3_1.getTotalMc1();
  applicationProxy.getDataSource("VECI_FIN_PNL").setMemberFilter("MC1_SIM", [total]);
};

MarginSimulatorV3_1.onSyncToSac = function() {
  var ids = JSON.parse(MarginSimulatorV3_1.getBuIds());
  var ds  = Table_PnL.getDataSource();
  ids.forEach(function(id) {
    ds.setMemberFilter("BU_VECI", [id]);
    ds.setUserInput("PAX_VOLUMEN",  MarginSimulatorV3_1.getBuVolume(id).toString());
    ds.setUserInput("TARIFA_MEDIA", MarginSimulatorV3_1.getBuAsp(id).toString());
  });
  ds.submitData();
};
```

---

## Estructura del repositorio

```
veci-margin-simulator/
├── veci-margin-simulator.js      # Web component v3 (Shadow DOM, sin dependencias)
├── veci-margin-simulator.json    # Descriptor widget SAC v3 (ID: com.veci.margin.simulator.v3)
├── README.md                     # Esta documentación
└── CHANGELOG.md                  # Historial de versiones
```

---

## Desarrollo y contribución

```bash
git clone https://github.com/enriquezmou-oss/veci-margin-simulator.git
cd veci-margin-simulator

# Editar veci-margin-simulator.js
node --check veci-margin-simulator.js   # verificar sintaxis antes de commit

git add .
git commit -m "feat: descripción del cambio"
git push origin main
```

---

## Licencia

MIT — © 2026 SAP EPM Architecture / Viajes El Corte Inglés
