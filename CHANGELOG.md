# Changelog

Este archivo recoge los cambios relevantes de DEL 27 siguiendo la estructura de [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/). Las fechas corresponden a las publicaciones del proyecto.

## [22.0.0] - 2026-12-27

### Añadido
- Kit de la Noche: diario local, álbum de recuerdos, playlist de la noche y resumen de estadísticas.
- Registro automático de vistas, uvas, deseos, temas y Modo Fiesta con deduplicación de 60 s y respeto al Modo invitado.
- Exportación de diario y álbum (.json), tarjetas SVG y resumen compartible / .txt.

## [23.0.0] - 2026-12-27

### Añadido
- Botón flotante «↑ Inicio», oculto arriba del todo en Inicio y en Modo Fiesta, Sala de espera, Solo cuenta atrás, Solo audio, Attract y Celebración.
- Cierre por scroll para `shortcuts-dialog` y el modal del Kit de la Noche, reutilizando `bindModalScrollDismiss()` de `js/app.js`.
- `css/ui-nav.css` y `js/ui-nav.js`: `overflow-x: clip`, `safe-area-inset`, `overscroll-behavior: contain` y ajustes para móvil, tablet, PC y TV.
- Contadores automáticos de uvas, brindis y fuegos conectados a `COUNTERS_KEY` del Kit de la Noche (caché `del-27-v23-cont`).

### Corregido
- Falso positivo de Gitleaks acotado en `.gitleaksignore` (`DIARY_KEY`).

## [Unreleased]

### Añadido

- Licencia MIT, guía de contribución, política de seguridad, plantillas de issues y pull requests, y archivo CODEOWNERS.
- Documentación de las claves, tipos y versión de exportación del estado local.
- Navigation Preload para navegaciones, favicon ICO multirresolución y feed RSS estático enlazado desde el HTML.
- Datos estructurados explícitos para el evento, la organización y la persona autora; metadatos de color para temas claros y oscuros.
- Modo ahorro ante conexiones 2G/`saveData`, presupuestos adaptativos para animaciones y renderizado diferido de secciones y tarjetas.
- Selectores nativos de archivos para exportar/importar JSON con alternativas compatibles, botones para pegar enlaces y detección de inactividad opcional.
- Flujo de integración continua con Gitleaks, comprobaciones de sintaxis, JSON/XML y rutas locales, y reporte de tamaños; Dependabot para GitHub Actions.
- Hook local de Gitleaks obligatorio en el flujo habitual (`.githooks/pre-commit` + `./scripts/install-hooks.sh`) y uso de Conventional Commits.
- Tests de lógica pura con el runner nativo `node --test` (`.test.mjs`, sin `package.json` ni dependencias): cuenta atrás, validadores, puerta del esquema de importación v5 y regla de `yaCelebrado2027` sobre `js/utils.js`; CI ejecuta `node --test`.
- Eliminados los enlaces de salto «Saltar a la navegación» y «Saltar a la radio» (se conserva «Saltar al contenido»), junto con su handler y sus reglas CSS.
- Bloque `<noscript>` visible cuando JavaScript está desactivado o no puede cargar.
- Timeout de 5 s por servidor en el failover de Radio Browser (antes 7 s), manteniendo la cancelación de búsquedas obsoletas con `AbortController` en radio y vídeos.
- Política CSP para limitar los recursos del documento y flujo de Lighthouse no bloqueante con informes como artefactos de CI.

### Seguridad

- Auditoría de inserciones: el texto externo se representa como texto, se limpian caracteres de control en títulos/eventos y no se usa `innerHTML` en los módulos.
- Los enlaces de portapapeles siguen validándose por los flujos existentes antes de abrir reproductores; no se envía contenido del portapapeles ni información de batería a servidores.

### Cambiado

- El trabajador de servicio activa Navigation Preload cuando está disponible y usa la respuesta precargada para navegaciones, con alternativa local sin conexión.
- Las miniaturas remotas se omiten también en conexiones lentas; el estado de ahorro se informa en español.
- Salto rápido al contenido; pestaña activa anunciada con `aria-current` y cuadro de diálogo de atajos de teclado accesible.
- Renderizado diferido de secciones secundarias, animaciones limitadas a 30 FPS en móvil o equipos con poca memoria (24 FPS en ahorro de batería) y a 60 FPS en escritorio.
- Caché del service worker a `del-27-v21`.
- Caché del service worker a `del-27-v24-cont` con `js/utils.js` precacheado junto al resto de módulos.
- Caché del service worker a `del-27-v25-cont` por los cambios del Kit de la Noche.
- Caché del service worker a `del-27-v26-cont` por la limpieza de identificadores de almacenamiento.
- Kit de la Noche: los identificadores `DIARY_KEY`/`PLAYLIST_KEY`/`COUNTERS_KEY` pasan a `*_STORAGE_ID` (sin sufijo `_KEY`); se elimina `.gitleaksignore` al desaparecer el falso positivo de Gitleaks.

### Corregido

- Kit de la Noche: al salir del Modo invitado ya no se filtran al almacenamiento real las entradas creadas como invitado; el diario se recarga desde el almacenamiento real y el snapshot interno se reconstruye sin generar entradas espurias.
- Kit de la Noche: deduplicación del registro automático entre pestañas. Solo la pestaña que origina un cambio genera la entrada del diario y las demás refrescan su snapshot, así el orden de llegada de los canales de sincronización ya no puede duplicar entradas. La lógica de diff vive en `js/utils.js` (`collectDiaryEntries`, `shouldRecordDiaryChange`) con tests.
- Modales en móvil: el cierre por scroll de `bindModalScrollDismiss` ahora también se activa cuando el gesto táctil empieza dentro del modal (en pantallas pequeñas apenas hay fondo tocable). Si el contenido aún puede desplazarse, el scroll interno continúa; al llegar al límite, el siguiente gesto vertical de 50 px cierra el modal. Caché del service worker a `del-27-v27-cont`.
- Botón «Instalar App» en móvil: se oculta al bajar con el scroll usando el mismo mecanismo `bottom-chrome-hidden` que la navegación inferior (reaparece al subir, tocar la pantalla o enfocar un control de cabecera). Caché del service worker a `del-27-v28-cont`.

## [v17] - 2026-12-26

### Añadido

- Filtro de país, selección aleatoria, notas locales para favoritas, historial fechado y estilos CSS del ecualizador.
- Enlace para saltar al contenido, preferencias de contraste y transparencia, modo de estímulos reducidos, aviso de invitado y pantalla encendida, sala de espera para TV y lectura de cuenta atrás a petición.
- Paleta Nochevieja en casa, ahorro de datos para miniaturas, distintivo de días en la aplicación y `humans.txt`.

### Cambiado

- Fundidos de volumen al cambiar de emisora y al apagar con temporizador, además de ducking opcional durante campanadas y brindis; los streams no se conectan a Web Audio.
- Esquema de exportación/importación a JSON v5, con compatibilidad para versiones anteriores.
- Caché del service worker a `del-27-v17` y metadatos PWA/SEO.

## [v16] - 2026-12-26

### Corregido

- Actualización inmediata del hito principal al cambiar la ciudad de Nochevieja.

## [v15] - 2026-12-26

### Añadido

- Juego opcional de las doce uvas, tempo Puerta del Sol, preuvas y brindis sintetizado; el audio solo se inicia tras una acción expresa.
- Selector de ciudad, avisos de Año Nuevo en los relojes, hitos rápidos y personales, mensajes y firmas personalizados, saludos multilingües opcionales y cuatro estilos de fuegos.
- Deseos con firma, fecha, propósitos completables, cápsulas del tiempo, reacciones sincronizadas, filtros, favoritos y tarjetas SVG descargables.
- Flujo de invitado rápido y limpieza de cambios temporales al salir del Modo Invitado.

### Cambiado

- Esquema de exportación/importación a JSON v4, compatible con versiones anteriores; caché a `del-27-v15`.

## [v14] - 2026-12-26

### Añadido

- Vídeos modernos de Internet Archive con filtro de años, descarte de material antiguo y ampliación explícita de resultados.
- Año visible, miniaturas con skeleton, apertura directa, historial de hasta diez vídeos, cola y búsquedas sugeridas de YouTube.

### Cambiado

- Esquema de datos exportables a JSON v3 y caché a `del-27-v14`.

## [v13] - 2026-12-26

### Añadido

- Auto-ocultado de navegación y mini-reproductor al desplazarse, sin interrumpir la música y respetando los modos especiales.
- Cierre de modales al desplazarse fuera de su contenido, manteniendo el desplazamiento dentro del modal.

### Cambiado

- Caché del service worker a `del-27-v13`.

## [v12] - 2026-12-26

### Añadido

- Paletas Naranja Clásico, Neón Lava y Dorado 27, Solo cuenta atrás, Solo audio móvil, salvapantallas y estadísticas locales.
- Dígitos gigantes 10..1 y campanada sintetizada opcional, respetando `prefers-reduced-motion`.
- Ecualizador CSS vinculado al volumen y estado de reproducción, Seguir viendo y cola de vídeos.

### Cambiado

- Exportación con estadísticas y cola; caché del service worker a `del-27-v12`.

## [v11] - 2026-12-26

### Añadido

- Navegación por hash, sincronización entre pestañas, Share Target y enlaces directos de emisoras y vídeos.
- Temporizador de apagado de radio y panel de Ajustes / Sobre DEL 27 con Modo invitado, exportación e importación JSON validadas.

### Corregido

- Título de la cuenta atrás al llegar a 2027.

### Cambiado

- Caché del service worker a `del-27-v11`.

## [v10] - 2026-12-26

### Añadido

- Media Session, título de pestaña dinámico, vibración respetuosa con movimiento reducido y avisos globales limitados sin telemetría.
- Recursos SEO/PWA, `robots.txt`, `sitemap.xml`, `.well-known/security.txt` y página local `offline.html`.

### Cambiado

- Caché del service worker a `del-27-v10`.

## [v9] - 2026-12-26

### Añadido

- Ilustraciones SVG originales para cabecera, radio, vídeos y modo sin conexión; versiones PNG para los formatos que las requieren.

### Cambiado

- Carátula del mini-reproductor y miniatura alternativa integradas en la interfaz.

## [v8] - 2026-12-26

### Añadido

- Almacenamiento local centralizado y validado, y migración de scripts a módulos ES.

## [v7] - 2026-12-26

### Añadido

- Estrategias PWA para recursos locales, APIs JSON y medios externos, actualización controlada del service worker y metadatos de instalación/publicación.
