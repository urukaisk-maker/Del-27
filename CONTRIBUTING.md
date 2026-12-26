# Contribuir a DEL 27

¡Gracias por ayudar a mejorar DEL 27! El proyecto se publica como una app estática en GitHub Pages y debe seguir siendo fácil de servir, mantener y usar sin instalaciones.

## Servir localmente

Se necesita Python 3, que normalmente ya está disponible en los sistemas de desarrollo:

```bash
python3 -m http.server 8000
```

Abre <http://localhost:8000/>. No abras `index.html` directamente con `file://`: los módulos ES y el service worker requieren HTTP o HTTPS.

## Estructura

- `index.html`: interfaz semántica y contenido en español.
- `css/styles.css`: diseño adaptable, estados de foco y preferencias de accesibilidad.
- `js/`: módulos JavaScript nativos; `state.js` centraliza el almacenamiento.
- `assets/`: iconos e imágenes locales.
- `manifest.json`, `sw.js` y `offline.html`: instalación PWA y uso sin conexión.
- `README.md`, `CHANGELOG.md` y documentos de este proyecto: guía, historial y políticas.

## Reglas del proyecto

- Mantén la solución estática: **sin frameworks, dependencias de ejecución, CDN ni bundler**.
- Usa módulos ES nativos y rutas relativas `./` para conservar la compatibilidad con GitHub Pages.
- Mantén los textos de la interfaz en español, salvo nombres propios y contenido externo citado.
- Inserta texto de APIs con `textContent` o una función de escape segura; no uses `innerHTML` para contenido externo o entradas de usuario.
- Valida los identificadores y las URL externas antes de construir enlaces, imágenes o reproductores.
- No rompas CORS de las radios: no añadas `crossorigin` a los streams, `createMediaElementSource` ni análisis Web Audio de emisoras externas.
- Respeta `prefers-reduced-motion`, teclado, foco visible, contraste y diseño móvil.
- Centraliza las escrituras y validaciones de `localStorage` en `js/state.js`; respeta el Modo invitado y `BroadcastChannel`.
- Si cambias recursos de la aplicación, actualiza el nombre de caché en `sw.js` y la documentación relacionada.
- Evita cambios ajenos al objetivo y explica en el pull request cómo probaste el comportamiento.

## Validaciones locales opcionales

El flujo de integración continua comprueba sintaxis JavaScript, JSON, XML, rutas locales, tamaño de archivos y secretos con Gitleaks. Si tienes [Gitleaks](https://github.com/gitleaks/gitleaks) instalado, puedes activar una comprobación opcional antes de cada commit creando `.git/hooks/pre-commit` con este contenido:

```sh
#!/bin/sh
if ! command -v gitleaks >/dev/null 2>&1; then
  echo "Gitleaks no está instalado; se omite la comprobación local." >&2
  exit 0
fi
gitleaks git --staged --redact
```

Después, dale permiso de ejecución con `chmod +x .git/hooks/pre-commit`. El hook es local y no se versiona ni añade dependencias a DEL 27.

Usa mensajes [Conventional Commits](https://www.conventionalcommits.org/es/v1.0.0/): `feat:` para funciones, `fix:` para correcciones, `docs:` para documentación y `chore:` para mantenimiento. Ejemplos: `feat: añadir búsqueda por país` y `docs: explicar la publicación en Pages`.

## Proponer cambios

1. Abre una issue para describir errores o propuestas grandes antes de cambiar la arquitectura.
2. Mantén cada pull request acotado y actualiza `README.md` y `CHANGELOG.md` cuando corresponda.
3. Prueba la página con el servidor local, comprueba las rutas relativas y revisa la consola del navegador.
4. No incluyas tokens, contraseñas, datos privados ni archivos generados que no sean necesarios.

Consulta [SECURITY.md](./SECURITY.md) para reportar problemas de seguridad.
