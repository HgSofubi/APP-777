# Bitácora — PWA

Tu planner semanal, hábitos, pendientes, metas y recordatorios, listo para instalarse como app en el celular y en la compu.

## 1. Probarlo en tu compu antes de subirlo (opcional)

```bash
npm install
npm run dev
```

Abre la URL que te muestre la terminal (normalmente `http://localhost:5173`).

## 2. Subirlo a internet (gratis) — Vercel

La forma más rápida sin usar la terminal:

1. Ve a [vercel.com](https://vercel.com) y crea una cuenta gratis (puedes usar tu cuenta de GitHub o de correo).
2. Sube esta carpeta completa a un repositorio de GitHub (puedes arrastrar los archivos directo en github.com → "Add file" → "Upload files").
3. En Vercel, dale a **"Add New Project"**, selecciona el repositorio que acabas de subir.
4. Vercel detecta automáticamente que es un proyecto Vite — no cambies nada, solo dale a **"Deploy"**.
5. En 1-2 minutos te da una URL tipo `https://bitacora-tuusuario.vercel.app`.

### Alternativa: Netlify

1. Ve a [netlify.com](https://netlify.com), crea cuenta gratis.
2. Arrastra la carpeta del proyecto **ya compilada** (ver paso 3 abajo) directo a la página de Netlify, o conéctalo a GitHub igual que con Vercel.

## 3. Si prefieres compilarlo tú mismo y subir solo el resultado

```bash
npm install
npm run build
```

Esto genera una carpeta `dist/` — esa carpeta es la que subes a Netlify (arrastrar y soltar) o a cualquier hosting estático.

## 4. Instalarla en tu celular (Android/iPhone)

1. Abre la URL que te dio Vercel/Netlify en Chrome (Android) o Safari (iPhone).
2. **Android (Chrome):** te va a aparecer un banner abajo que dice "Agregar a pantalla de inicio" — o desde el menú (⋮) → "Instalar app".
3. **iPhone (Safari):** toca el botón de compartir (cuadrito con flecha) → "Agregar a pantalla de inicio".
4. Listo — el ícono aparece como cualquier otra app, sin la barra del navegador.

## 5. Instalarla en tu compu (Windows/Mac)

1. Abre la URL en Chrome o Edge.
2. Verás un ícono de instalación (⊕ o una pantallita) en la barra de direcciones, a la derecha.
3. Dale clic → "Instalar". Se abre como ventana propia, con su ícono en el escritorio/taskbar.

## 6. Activar recordatorios con notificaciones reales

1. Abre la app (ya instalada).
2. Ve a la pestaña **Recordatorios**.
3. Dale clic a **"Activar"** cuando te pida permiso de notificaciones — tu navegador/sistema te va a preguntar, dale "Permitir".
4. A partir de ahí, tus recordatorios sonarán y mostrarán notificación del sistema aunque tengas la app en segundo plano.

**Importante sobre las notificaciones:** funcionan mientras la app/navegador esté abierto en algún momento del día (puede estar minimizado o en otra pestaña) — el celular o la compu tienen que estar encendidos y la app no haber sido cerrada por completo del todo el día. No son notificaciones push "verdaderas" tipo WhatsApp que llegan con la app 100% cerrada y el navegador apagado — eso requeriría un servidor backend, que no forma parte de este proyecto. Para tu uso diario (la tienes abierta en algún momento de la mañana) funcionará perfecto.

## 7. Tus datos

Todo se guarda en el almacenamiento local de tu navegador/dispositivo (no se sube a ningún servidor). Eso significa:

- Tus datos viven en **ese** navegador/dispositivo específico.
- Si instalas la app en el cel y en la compu, son **dos copias independientes** — no se sincronizan solas.
- Usa el botón **"Exportar datos"** (al final de la app) de vez en cuando como respaldo, y **"Importar datos"** si quieres pasar tu información de un dispositivo a otro.

## Estructura del proyecto

```
bitacora-pwa/
├── index.html          ← punto de entrada
├── vite.config.js       ← configuración de Vite + PWA (manifest, service worker)
├── package.json
├── src/
│   ├── main.jsx          ← monta la app
│   ├── App.jsx            ← toda la lógica y UI de Bitácora
│   ├── storage.js         ← guarda datos en localStorage
│   └── notifications.js   ← maneja permisos y envío de notificaciones
└── public/
    ├── icon-192.png, icon-512.png, icon-maskable-512.png  ← íconos de la app
    └── favicon.svg
```
