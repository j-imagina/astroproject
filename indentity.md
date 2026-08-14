# HabitApp — Guía de estilo (Design System)

Guía de referencia para la construcción del frontend de HabitApp, software de gestión de propiedades/condominios.

## Concepto de marca

La identidad visual parte de una idea simple: **el edificio es la estructura, el cielo es la marca**.

- La base de la interfaz (fondos, superficies, texto) usa neutros que evocan concreto y materiales de construcción reales: sobrios, blancos, grises cálidos.
- El único color de marca —"cielo de tarde"— representa la apertura, la vista, lo aspiracional por encima del edificio. Se reserva para lo que el usuario debe notar: acciones principales, estados activos, logo.

Esto nos aleja deliberadamente del azul/violeta genérico que usa casi todo el software de esta categoría (Altto, condominio.app, etc.), sin caer en paletas "cálidas de barro" (terracota) ni "orgánicas" (verde sage, que se lee como herbolaria/wellness).

---

## 1. Colores

### Color de marca — Cielo de tarde

| Token | Hex | Uso |
| --- | --- | --- |
| `brand-50` | `#EAF3F5` | Fondos de tarjetas y badges con color de marca |
| `brand-200` | `#B9D9E1` | Bordes con color, estados hover suaves |
| `brand-500` | `#5093AC` | **Color primario** — botones, logo, íconos activos, links |
| `brand-700` | `#2E5EF70` (ver nota) | Texto sobre fondos claros de marca (`brand-50`) |
| `brand-900` | `#123D44` | Modo oscuro, acentos fuertes, headers destacados |

> Nota: `brand-700` es `#2E5E70`.

**Regla de contraste:** nunca aclarar `brand-500` más allá de `#6BA8BE` para elementos con texto blanco encima — a partir de ahí el contraste cae por debajo de lo legible. Si se necesita un tono más claro, usarlo solo como fondo con texto oscuro (`brand-700` o `neutral-900`).

### Neutros / estructura

| Token | Hex | Uso |
| --- | --- | --- |
| `surface-0` | `#FFFFFF` | Fondo principal de la app |
| `surface-1` | `#F7F6F4` | Tarjetas, filas de listas, fondos secundarios |
| `border` | `#EAEAE7` | Bordes sutiles, divisores |
| `text-secondary` | `#7A7D7A` | Texto de apoyo, captions, metadatos |
| `text-primary` | `#2B2B29` | Texto principal, títulos |

### Semántico

| Estado | Fondo | Texto |
| --- | --- | --- |
| Pagado / al día | `#DCEDF1` | `#215061` |
| Vencido / crítico | `#FBEAEA` | `#8C2E2E` |
| Neutro / pendiente | `#F7F6F4` | `#7A7D7A` |

**Regla:** el color semántico se usa solo en badges, pills y alertas puntuales — nunca como color de fondo de secciones completas. Evitar "semáforo" de colores (verde/amarillo/rojo/azul todos a la vez); en HabitApp el vencido (rojo) es la única alerta que rompe la paleta neutra + marca.

---

## 2. Tipografía

| Uso | Fuente | Peso | Tamaño |
| --- | --- | --- | --- |
| H1 | Quicksand | 600 | 28px |
| H2 | Quicksand | 600 | 20px |
| Subtítulo / label destacado | Inter | 500 | 15px |
| Cuerpo | Inter | 400 | 14px |
| Caption / metadata | Inter | 400 | 12px |

- **Quicksand** se reserva exclusivamente para títulos y números grandes (contadores, montos destacados). Sus terminales redondeadas son la razón por la que se eligió — evitar sustituirla por fuentes geométricas de ángulos rectos (ej. Space Grotesk), que rompen la sensación "suave" de la marca.
- **Inter** se usa para todo lo demás: UI, formularios, tablas, texto de cuerpo. No mezclar con otra fuente sans para body text.
- Line-height de cuerpo: `1.6`–`1.7`.
- Nunca usar más de dos familias tipográficas en una misma pantalla.

### Import (Google Fonts)

```html
<link href="https://fonts.googleapis.com/css2?family=Quicksand:wght@600&family=Inter:wght@400;500&display=swap" rel="stylesheet">
```

```css
--font-heading: 'Quicksand', sans-serif;
--font-body: 'Inter', sans-serif;
```

---

## 3. Forma y superficie

- **Border-radius:**
  - Tarjetas / contenedores principales: `20–24px`
  - Sub-tarjetas, filas de lista, íconos contenedores: `12–16px`
  - Badges, pills, botones: `16–20px` (o `border-radius: 999px` para pill completo)
  - Nunca usar esquinas cuadradas (`0–4px`) en ningún componente interactivo.

- **Sombras:** siempre con tinte de color, nunca gris genérico.
  
  ```css
  /* Sombra de tarjeta */
  box-shadow: 0 8px 24px rgba(80, 147, 172, 0.10), 0 2px 6px rgba(80, 147, 172, 0.06);

  /* Sombra de botón primario */
  box-shadow: 0 6px 16px rgba(80, 147, 172, 0.25);
  ```

- **Fondo base:** blanco (`#FFFFFF`) como lienzo principal. El gris (`surface-1`) se usa para diferenciar bloques dentro de una tarjeta blanca, no como fondo de página.

- Evitar bordes dobles (borde + sombra) en el mismo elemento — usar uno u otro según la jerarquía.

---

## 4. Componentes — reglas rápidas

### Botón primario

```css
background: var(--brand-500);
color: #FFFFFF;
border: none;
border-radius: 16px;
padding: 14px 22px;
font-family: var(--font-body);
font-weight: 500;
box-shadow: 0 6px 16px rgba(80, 147, 172, 0.25);
```

### Badge / estado

```css
border-radius: 20px;
padding: 5px 12px;
font-size: 12px;
font-weight: 500;
/* fondo + texto según tabla semántica de arriba */
```

### Tarjeta

```css
background: #FFFFFF;
border-radius: 24px;
padding: 24px;
box-shadow: 0 8px 24px rgba(80, 147, 172, 0.10);
```

---

## 5. Lo que NO hacer

- No usar azul genérico tipo Bootstrap/Material (`#3355E0` o similares) — ya se descartó por sobreusado en la categoría.
- No usar violeta como color de marca — es el color que ya usa la competencia directa (Altto).
- No usar verde sage/salvia como color principal — se lee como wellness/herbolaria, no como proptech.
- No usar más de un color de acento por pantalla, fuera de los estados semánticos definidos.
- No usar esquinas rectas ni sombras grises planas — rompe la identidad "suave" de la marca.
- No mezclar Quicksand en textos largos de cuerpo — solo para títulos y números destacados.

---

## 6. Tokens CSS sugeridos

```css
:root {
  /* Marca */
  --brand-50: #EAF3F5;
  --brand-200: #B9D9E1;
  --brand-500: #5093AC;
  --brand-700: #2E5E70;
  --brand-900: #123D44;

  /* Estructura */
  --surface-0: #FFFFFF;
  --surface-1: #F7F6F4;
  --border: #EAEAE7;
  --text-primary: #2B2B29;
  --text-secondary: #7A7D7A;

  /* Semántico */
  --bg-success: #DCEDF1;
  --text-success: #215061;
  --bg-danger: #FBEAEA;
  --text-danger: #8C2E2E;

  /* Tipografía */
  --font-heading: 'Quicksand', sans-serif;
  --font-body: 'Inter', sans-serif;

  /* Forma */
  --radius-card: 24px;
  --radius-element: 16px;
  --radius-pill: 20px;
}
```
