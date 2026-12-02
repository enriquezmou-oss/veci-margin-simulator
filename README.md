# VECI Commercial Margin & P×Q Simulator

**SAP Analytics Cloud Custom Widget — v1.0.0**

Simulador interactivo de rentabilidad comercial para Viajes El Corte Inglés (VECI), conectado al modelo `VECI_FIN_PNL` de SAP Analytics Cloud. Permite a directivos y controllers ajustar en tiempo real el volumen de pasajeros, la tarifa media y el mix de canal digital de cada unidad de negocio, y ver al instante su impacto en TTV Bruto, Venta Neta y Margen de Contribución I.

---

## Características v1.0.0

| Funcionalidad | Descripción |
|---|---|
| **4 Unidades de Negocio** | BU1 Vacacional, BU2 Empresas, BU3 Tour Operadores, BU4 Banco de Camas |
| **Slider de Volumen** | Pasajeros / Room-nights en miles por BU (hasta 300k pax) |
| **Slider de Tarifa Media (ASP)** | Precio medio del paquete o reserva en € por BU |
| **Slider Mix Digital** | % canal Web/App/XML vs Oficina Física; ajusta margen unitario automáticamente |
| **Parámetros globales de mercado** | Inflación Proveedores (COGS %), Traspaso a Tarifa (Pass-Through %), Comisión Variable |
| **KPIs ejecutivos** | TTV Bruto, Venta Neta, Margen MC I y Pasajeros con tarifa media ponderada |
| **Cascada Waterfall SVG** | TTV Bruto → Proveedores → Venta Neta → Comisiones → Margen MC I en tiempo real |
| **Comparativa de escenarios** | Guardado de escenario A y B con delta de MC I en la cascada |
| **Logo SAP integrado** | Branding corporativo vectorial en azul SAP `#005BD3` |
| **Sincronización VECI_FIN_PNL** | Evento `onSyncToSac` para writeback al modelo de planificación SAC |

---

## Unidades de Negocio incluidas

| ID | Nombre | Pax base | ASP base | Mix Digital base | Margen físico | Margen digital |
|---|---|---|---|---|---|---|
| `BU1` | Vacacional & Red Oficinas | 140 k | 950 € | 25% | 15,5% | 10,5% |
| `BU2` | Viajes Corporativos (Empresas) | 180 k | 420 € | 65% | 11,5% | 8,5% |
| `BU3` | Tour Operadores | 65 k | 780 € | 45% | 16,5% | 12,0% |
| `BU4` | Banco de Camas (XML/B2B) | 110 k | 240 € | 92% | 10,0% | 7,5% |

> **Nota:** El margen digital es menor que el físico por las comisiones de plataforma, aunque el canal digital escala con mayor volumen sin coste de red.

---

## Instalación en SAP Analytics Cloud

1. Accede a **SAC → Customization → Custom Widgets**
2. Haz clic en **"+ Add Custom Widget"**
3. Sube el archivo `veci-margin-simulator.json`
4. El widget se sirve automáticamente desde GitHub Pages:
   ```
   https://enriquezmou-oss.github.io/veci-margin-simulator/veci-margin-simulator.js
   ```
5. Arrastra el widget a cualquier Story o Page de SAC

---

## Propiedades configurables desde SAC Builder

| Propiedad | Tipo | Por defecto | Descripción |
|---|---|---|---|
| `cogsInflation` | number | 0 | Inflación de proveedores (0.05 = 5%) |
| `passThrough` | number | 0.5 | % de la subida COGS traspasada a tarifa (0.5 = 50%) |
| `commRate` | number | 0.035 | Comisión variable sobre TTV (0.035 = 3,5%) |

---

## Métodos SAC Scripting

```javascript
// Leer datos del widget en SAC Application Builder
var volBU1 = MarginSimulator_1.getBuVolume("BU1");   // → pasajeros totales (no en miles)
var aspBU2 = MarginSimulator_1.getBuAsp("BU2");       // → tarifa media efectiva con pass-through en €
var mc1BU3 = MarginSimulator_1.getBuMc1("BU3");       // → Margen MC I de BU3 en k€
var mc1Tot = MarginSimulator_1.getTotalMc1();          // → MC I total del portfolio en k€
```

---

## Eventos SAC

```javascript
// En el panel de eventos del widget SAC:
MarginSimulator_1.onChange = function() {
  // Se dispara al mover cualquier slider
  var total = MarginSimulator_1.getTotalMc1();
  applicationProxy.getDataSource("VECI_FIN_PNL").setMemberFilter("MC1_SIM", [total]);
};

MarginSimulator_1.onSyncToSac = function() {
  // Escribir volumen y ASP de cada BU al modelo de planificación VECI_FIN_PNL
  var bus = ["BU1", "BU2", "BU3", "BU4"];
  var ds = Table_PnL.getDataSource();
  bus.forEach(function(id) {
    var vol = MarginSimulator_1.getBuVolume(id);
    var asp = MarginSimulator_1.getBuAsp(id);
    ds.setMemberFilter("BU_VECI", [id]);
    ds.setUserInput("PAX_VOLUMEN", vol.toString());
    ds.setUserInput("TARIFA_MEDIA", asp.toString());
  });
  ds.submitData();
};
```

---

## Lógica financiera

El margen unitario de cada BU se calcula como media ponderada del margen físico y digital:

```
takeRate = baseMarginPhysical × (1 − digitalShare) + baseMarginDigital × digitalShare
```

La tarifa efectiva incorpora el pass-through de inflación de proveedores:

```
effectiveASP = ASP × (1 + cogsInflation × passThrough)
TTV          = Pax(k) × effectiveASP
COGS         = Pax(k) × ASP_base × (1 − takeRate) × (1 + cogsInflation)
VentaNeta    = TTV − COGS
Comisiones   = TTV × commRate
MC I         = VentaNeta − Comisiones
```

---

## Estructura del repositorio

```
veci-margin-simulator/
├── veci-margin-simulator.js      # Web component (Shadow DOM, sin dependencias)
├── veci-margin-simulator.json    # Descriptor del widget SAC
├── README.md                     # Esta documentación
└── CHANGELOG.md                  # Historial de versiones
```

---

## Desarrollo y contribución

El widget está implementado como un **Web Component estándar** con Shadow DOM. No tiene dependencias externas — todo el renderizado (incluida la gráfica SVG) es nativo.

```bash
git clone https://github.com/enriquezmou-oss/veci-margin-simulator.git
cd veci-margin-simulator

# Editar veci-margin-simulator.js
# Los cambios se publican automáticamente vía GitHub Pages

git add .
git commit -m "feat: descripción del cambio"
git push origin main
```

GitHub Pages sirve el JS directamente. SAC recarga el widget en el siguiente refresh de la Story.

---

## Relación con otros widgets VECI_FIN_PNL

| Widget | Repositorio | Función en el modelo |
|---|---|---|
| **veci-margin-simulator** | este repositorio | Top-Line: P×Q, mix canal, margen comercial |
| VECI Headcount Simulator | *(próximamente)* | Estructura de plantilla fija y temporal |
| CAPEX Investment Simulator | [sac-capex-simulator-widget](https://github.com/enriquezmou-oss/sac-capex-simulator-widget) | Inversiones, amortización, VAN/TIR |

---

## Licencia

MIT — © 2026 SAP EPM Architecture / Viajes El Corte Inglés
