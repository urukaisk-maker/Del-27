# Contribuir a DEL 27

¡Gracias por ayudar a mejorar DEL 27! El proyecto se publica como una app estática en GitHub Pages y debe seguir siendo fácil de servir, mantener y usar sin instalaciones.

## Servir localmente

Se necesita Python 3 para servir y Node 20+ para los tests. No hay nada que instalar: sin `package.json`, sin `node_modules/` y sin dependencias de desarrollo.

```bash
python3 -m http.server 8000     # servir la app
node --test                     # tests de lógica pura con el runner nativo de Node
```

Abre <http://localhost:8000/>. No abras `index.html` directamente con `file://`: los módulos ES y el service worker requieren HTTP o HTTPS.

## Estructura

- `index.html`: interfaz semántica y contenido en español.
- `css/styles.css`: diseño adaptable, estados de foco y preferencias de accesibilidad.
- `js/`: módulos JavaScript nativos; `state.js` centraliza el almacenamiento y `utils.js` reúne las funciones puras (cuenta atrás, validadores, puerta del esquema de importación) probadas con `node --test`.
- `tests/`: tests `.test.mjs` de lógica pura (`node --test`); se añaden solo para la lógica crítica: cuenta atrás, validadores, importación v5 y `yaCelebrado2027`. Lo que toca DOM, `localStorage` o red no va aquí: se prueba a mano en el navegador.
- `.githooks/` y `scripts/install-hooks.sh`: hook local de Gitleaks versionado y su instalador.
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

## Validaciones locales y hook de seguridad

Antes de cada commit ejecuta `node --test`. El flujo de integración continua comprueba además sintaxis JavaScript, JSON, XML, rutas locales, tamaño de archivos y secretos con Gitleaks.

### Hook local de seguridad (obligatorio en el flujo habitual)

Tras el incidente del token filtrado, la comprobación local de secretos **no es opcional**: es la barrera que evita que se repita. El hook está versionado en `.githooks/pre-commit` y se activa por clon con:

```bash
./scripts/install-hooks.sh
```

Eso hace `chmod +x` sobre el hook y `git config core.hooksPath .githooks`. En cada commit ejecuta `gitleaks protect --staged --redact --verbose`; si Gitleaks devuelve un código distinto de 0 (o no está instalado), el commit se aborta. Instala Gitleaks con `sudo pacman -S gitleaks` (Garuda/Arch) o desde las [releases oficiales](https://github.com/gitleaks/gitleaks/releases).

Verifica que funciona:

```bash
echo "ghp_test123" > test.txt && git add test.txt && git commit -m "test"  # debe fallar
git reset HEAD test.txt && rm test.txt
```

Si un falso positivo confirmado te bloquea, puedes saltar el hook solo en ese commit con `git commit --no-verify`, asumiendo que revisas manualmente lo que subes: úsalo únicamente si estás seguro de que no hay ningún secreto.

Usa mensajes [Conventional Commits](https://www.conventionalcommits.org/es/v1.0.0/): `feat:` para funciones, `fix:` para correcciones, `docs:` para documentación y `chore:` para mantenimiento. Ejemplos: `feat: añadir búsqueda por país` y `docs: explicar la publicación en Pages`.

## Proponer cambios

1. Abre una issue para describir errores o propuestas grandes antes de cambiar la arquitectura.
2. Mantén cada pull request acotado y actualiza `README.md` y `CHANGELOG.md` cuando corresponda.
3. Ejecuta `node --test`, prueba la página con el servidor local, comprueba las rutas relativas y revisa la consola del navegador.
4. No incluyas tokens, contraseñas, datos privados ni archivos generados que no sean necesarios.

Consulta [SECURITY.md](./SECURITY.md) para reportar problemas de seguridad.
