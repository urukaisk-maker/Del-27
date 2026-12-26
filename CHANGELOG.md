# Registro de cambios — DEL 27

## v12 — Nochevieja Pro

- Añadidas las paletas Naranja Clásico, Neón Lava y Dorado 27, con migración automática desde los nombres de tema anteriores.
- Añadidos Solo cuenta atrás, Solo audio para móvil y salvapantallas tras dos minutos sin interacción en Modo Fiesta.
- Añadidos dígitos gigantes 10..1 y campanada sintetizada opcional; todos los efectos respetan `prefers-reduced-motion`.
- Añadidos ajustes persistentes para el salvapantallas y Wake Lock, además de estadísticas locales reiniciables.
- Añadido ecualizador CSS de diez barras vinculado al volumen y al estado de reproducción, sin analizar streams externos.
- Añadidos Seguir viendo y cola de vídeos de Internet Archive; ampliada la exportación con estadísticas y cola, conservando la importación del esquema anterior.
- Actualizada la caché del service worker a `del-27-v12`.
- No se añadió QR: el entorno disponible no permitió verificar un escaneo real y se evitó presentar un código no comprobado.

## v11 — Enlaces, sincronización y privacidad

- Añadida navegación por enlaces hash para secciones, Modo Fiesta, cuenta atrás, emisoras y vídeos; las emisoras se preparan sin reproducción automática.
- Añadida sincronización validada entre pestañas para favoritos, ajustes, celebración, deseos y estado de reproducción.
- Añadida recepción de vídeos compartidos mediante Share Target y botón para copiar enlaces directos de emisoras y vídeos.
- Añadido temporizador de radio con cuenta atrás y opciones de 15, 30 y 60 minutos.
- Añadido panel accesible de Ajustes / Sobre DEL 27 con modo invitado, selector de tema, exportación e importación JSON con esquema validado y límite de 1 MB.
- Corregido el título de la cuenta atrás al llegar a 2027; actualizada la caché del service worker a `del-27-v11`.

## v10 — Mejoras rápidas

- Añadidos controles de reproducir, pausar y detener con Media Session, metadatos localizados de emisora y título dinámico de pestaña.
- Añadida vibración breve al celebrar, respetando `prefers-reduced-motion`.
- Añadidos preconnect, dns-prefetch, `robots.txt`, `sitemap.xml` y `.well-known/security.txt`.
- Añadida página local `offline.html`, incluida en la caché para fallos de navegación sin conexión.
- Añadidos avisos globales limitados para errores y rechazos de promesas, sin telemetría.
- Añadido `.nojekyll`; actualizado el service worker a `del-27-v10`.

## v9 — Recursos visuales

- Añadidos el fondo de cabecera, carátula de radio, miniatura de respaldo y emblema sin conexión en SVG.
- Generadas las versiones PNG de cabecera, carátula, miniatura y vista previa social.
- Conectadas las ilustraciones al mini-reproductor y a los resultados de vídeo.

## v8 — Estado local por módulos

- Centralizado el acceso validado al almacenamiento local y migrados los scripts de la aplicación a módulos ES.

## v7 — Estrategias PWA

- Incorporadas estrategias diferenciadas para recursos locales, APIs JSON y medios externos.
- Añadida la actualización controlada del service worker y los metadatos principales de instalación y publicación.
