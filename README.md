# DEL 27 — Bienvenida 2027 🧙

![DEL 27 · Hero 2027](./assets/hero-2027.png)

[![Validaciones estáticas](https://github.com/urukaisk-maker/Del-27/actions/workflows/ci.yml/badge.svg)](https://github.com/urukaisk-maker/Del-27/actions/workflows/ci.yml)
[![Lighthouse](https://github.com/urukaisk-maker/Del-27/actions/workflows/lighthouse.yml/badge.svg)](https://github.com/urukaisk-maker/Del-27/actions/workflows/lighthouse.yml)

Aplicación web estática y PWA para celebrar la llegada de 2027. HTML, CSS y JavaScript nativos, sin frameworks, sin bundler, sin `package.json`, sin analítica y sin servidor propio. Consume APIs públicas gratuitas sin clave; todo el estado se guarda en el navegador y respeta el Modo invitado.

**App en vivo:** https://del27.urukais.com · **Repositorio:** https://github.com/urukaisk-maker/Del-27 · **Marca:** https://urukais.com

## Enlaces del proyecto

- Repositorio: [urukaisk-maker/Del-27](https://github.com/urukaisk-maker/Del-27)
- Aplicación publicada: [del27.urukais.com](https://del27.urukais.com/)
- [Contribuir](./CONTRIBUTING.md) · [Seguridad](./SECURITY.md) · [Licencia MIT](./LICENSE)
- [Novedades RSS](./feed.xml)

## Funciones

- Cuenta atrás en vivo hasta el 1 de enero de 2027 y celebración cuando llega el año.
- Cuenta atrás con animación de volteo por dígito; la llegada se celebra una sola vez y queda registrada con `yaCelebrado2027`.
- Simulación de la llegada disponible en Modo Fiesta para probar destello, confeti, fuegos y mensaje sin esperar a 2027.
- Preuvas con cuenta final independiente del 10 al 1, opción de leer los números en letras y sin marcar la llegada como celebrada.
- Juego opcional de las doce uvas, con ritmo Puerta del Sol (cuatro cuartos y doce campanadas), sonido sintetizado solo al iniciar expresamente y mensaje de buena suerte al completarlo.
- Selector de ciudad para la cuenta atrás principal, avisos cuando las ciudades de los relojes entran en 2027 y accesos a Nochebuena, Año Nuevo en Tokio, Año Nuevo Chino 2027 e hitos personales.
- Brindis sintetizado «¡Chin-chin!», mensaje y firma personalizables, rotación opcional de saludos y estilos de fuegos Clásico, Dorado, Neón y Lluvia de estrellas.
- Campanadas sintetizadas opcionales mediante Web Audio. Permanecen apagadas hasta que se activan expresamente; no hay reproducción automática ni archivos de audio externos.
- Relojes de Tokio, Sídney, Madrid, Londres, Nueva York y Ciudad de México.
- Fuegos artificiales animados y Modo TV / Fiesta, con pantalla completa y bloqueo de pantalla cuando el navegador lo permite.
- Paletas Naranja Clásico, Neón Lava, Dorado 27 y Nochevieja en casa; en Fiesta, chispas ambientales ligeras y fuegos suaves, desactivados con `prefers-reduced-motion`.
- Vistas Solo cuenta atrás y Solo audio para móvil; el salvapantallas automático muestra una vista limpia tras dos minutos sin interacción en Modo Fiesta.
- Cuenta final visible de 10 a 1 y campanada sintetizada opcional. El sonido solo funciona después de activar expresamente las campanadas.
- Emisoras de radio en directo con búsqueda por nombre o país, géneros, filtro por país, emisoras en español y favoritos. Incluye selección aleatoria, notas para favoritas, historial fechado y estilos de ecualizador CSS (barras, puntos o línea). El buscador espera 350 ms antes de consultar y reutiliza en memoria las consultas ya realizadas.
- Reproducción persistente de audio, con controles de pausa, parada y volumen, ecualizador visual CSS de diez barras e indicador «EN DIRECTO». El ecualizador es visual CSS por compatibilidad CORS con radios externas: no analiza el sonido y así se evita silenciar streams.
- La última emisora y hasta ocho emisoras escuchadas quedan guardadas localmente; se reanudan solo al pulsar un control. Las estadísticas locales cuentan emisoras únicas, vídeos abiertos y países; el número de deseos refleja los deseos conservados.
- Integración con Media Session para mostrar la emisora, su país y género, y ofrecer controles de reproducción desde el sistema. Usa el logotipo HTTPS de la emisora si es válido y la carátula DEL 27 como alternativa.
- Reconexión automática de radio limitada a tres intentos, con esperas progresivas; una reproducción estable de 30 segundos restablece el contador.
- Búsqueda de vídeos de Internet Archive con categorías, favoritos, miniaturas con alternativa visual, paginación y filtro de año. Por defecto prioriza 2022–2027, descarta material antiguo reconocible y permite ampliar explícitamente a 2020+ o a todos los años.
- Apertura directa de identificadores y enlaces de Archive.org, etiqueta de año visible, búsqueda explícita más amplia cuando no hay resultados modernos e historial local de hasta diez vídeos recientes.
- Acción Seguir viendo para el último vídeo de Internet Archive y una cola local de reproducción con opciones para reanudarla, avanzar y vaciarla.
- Reproducción de enlaces o identificadores de YouTube mediante el dominio de privacidad mejorada `youtube-nocookie.com`.
- Búsquedas sugeridas de directos y vídeos 4K recientes en YouTube, sin clave de API; sus enlaces se pueden pegar en el reproductor integrado.
- Validación de identificadores de Archive.org y de los 11 caracteres de YouTube antes de abrir reproductores; los iframes usan una política de referencia estricta y un entorno aislado compatible con la reproducción.
- Carrusel de hasta diez efemérides del día consultadas en Wikipedia en español, con contador, navegación y enlace seguro al artículo de cada hecho.
- Instalación como aplicación cuando el navegador ofrece esa opción, y función para compartir el enlace.
- Interfaz adaptable a móvil, tableta, ordenador y pantalla grande; respeta la preferencia de movimiento reducido.
- Animaciones pausadas al ocultar la pestaña y ajustadas a la pantalla, memoria, procesadores y batería cuando el navegador ofrece esos datos.
- Modo de ahorro de datos/conexión lenta para evitar miniaturas remotas. La preferencia `saveData` y las redes 2G muestran un aviso discreto.
- Exportación e importación JSON con selectores de archivos nativos cuando están disponibles y descarga/selector tradicional como alternativa; botones para pegar enlaces solicitan permiso solo al usarlos.
- La detección nativa de inactividad es opcional y solo se activa con permiso expreso; el temporizador de salvapantallas existente continúa siendo la alternativa.
- Enlace para saltar al contenido, modo de estímulos reducidos y ajustes para contraste alto, transparencia reducida y colores forzados. El modo Sala de espera presenta la cuenta atrás y los relojes sin controles; la lectura por voz se activa únicamente al pedirla.
- Título de pestaña contextual, vibración breve de celebración cuando está disponible y avisos discretos ante errores globales, con limitación para evitar saturación.
- Navegación de pestañas accesible por teclado y lector de pantalla; la cuenta atrás anuncia cambios solo una vez por minuto y el reproductor modal mantiene y devuelve el foco.
- Enlaces directos por hash a secciones, Modo Fiesta, cuenta atrás, emisoras y vídeos. Los enlaces de radio preparan la emisora, pero nunca inician el audio automáticamente.
- Sincronización entre pestañas de favoritos, ajustes, celebración y estado de la emisora, mediante `BroadcastChannel` y con eventos de almacenamiento como alternativa.
- Temporizador de apagado de radio a 15, 30 o 60 minutos, con cuenta atrás y cancelación.
- Panel accesible de Ajustes / Sobre DEL 27 con modo invitado, selector de tema, exportación e importación de datos JSON y resumen de privacidad.
- Ajuste para recordar la preferencia de mantener la pantalla encendida; Wake Lock se solicita de forma segura y depende del soporte del navegador.
- Recepción de enlaces compartidos a vídeos mediante Share Target. Solo se aceptan enlaces válidos de YouTube o Internet Archive.
- Favoritos, última emisora, historial, preferencias y estado de celebración guardados localmente cuando el modo invitado está desactivado. No se envían a un servidor de DEL 27.
- Caché local de la aplicación y página `offline.html` cuando una navegación no puede completarse sin conexión. Las búsquedas y retransmisiones requieren conexión.

## Deseos 2027

La pestaña **Deseos** permite guardar deseos y propósitos con firma opcional, fecha relativa y reacciones locales (❤️, 🎉 y ✨). Los propósitos se pueden marcar como completados; al completarlos aparece confeti. Los filtros permiten buscar por autor o texto, tipo, favoritos y fecha.

Una **cápsula del tiempo** puede abrirse ahora, el 1 de enero de 2027 o el 1 de enero de 2028. Antes de su fecha solo se muestran la firma y el aviso de desbloqueo. Hay un carrusel local de frases inspiradoras cuando la lista no tiene resultados y cada deseo desbloqueado se puede descargar como tarjeta SVG con la marca DEL 27.

El botón **Pasar el móvil (modo invitado rápido)** abre un formulario limpio para otra persona. El modo invitado permanece activo al volver a Inicio: los cambios de esa sesión solo viven en memoria y se descartan al salir del modo o cerrar la página. Los deseos, reacciones y otros datos personales no se envían a DEL 27 ni a terceros.

## Vista previa e imágenes

![Vista previa social de DEL 27 en negro y naranja](./assets/og-del27.png)

### Arte visual de la app

| Recurso | Imagen |
| --- | --- |
| Carátula de respaldo para la radio | ![Carátula futurista de DEL 27 para la radio](./assets/radio-cover.png) |
| Miniatura de respaldo para vídeos | ![Pantalla holográfica naranja de respaldo para vídeos](./assets/video-fallback.png) |

## Kit de la Noche y revisión de interfaz (v22–v23)

Desde el pie de la app se abre **🌙 Noche del 27** con cuatro pestañas:
- **Diario**: registro local de vistas, uvas, deseos, temas y modos (dedupe 60 s, respeta Modo invitado).
- **Álbum**: tarjetas SVG exportables de deseos y celebraciones.
- **Playlist**: emisora/vídeo actual, sugerencias de Nochevieja y preparación sin autoplay.
- **Resumen**: contadores locales (incluidos uvas, brindis y fuegos), compartir y descarga `.txt`.

La revisión v23 añade el botón flotante **↑ Inicio**, cierra los modales pendientes al hacer scroll y refina márgenes, `safe-area-inset` y modos de pantalla grande sin romper la filosofía nativa ni la CSP.

## APIs y servicios gratuitos

- **Radio Browser:** búsqueda de emisoras mediante sus servidores HTTPS `de1.api.radio-browser.info`, `nl1.api.radio-browser.info` y `at1.api.radio-browser.info`. Se priorizan emisoras en español y se muestran solo streams HTTPS activos.
- **Internet Archive:** búsqueda de vídeos en `archive.org/advancedsearch.php`, limitada a elementos del tipo `movies`. El filtro inicial es **Modernos (2022–2027)**; también se puede elegir **Últimos (2024–2027)**, **2020+** o **Todos**. El rango se aplica en la consulta y se vuelve a validar antes de mostrar resultados; ampliar los años requiere pulsar el botón correspondiente. Las páginas se cargan progresivamente.
- **Wikipedia en español:** efemérides del día mediante `es.wikipedia.org/api/rest_v1/feed/onthisday/events/`.
- **Reproductores integrados:** `archive.org/embed/` para vídeos de Internet Archive y `www.youtube-nocookie.com/embed/` para YouTube. No requieren una clave de API.

Estos servicios son externos a DEL 27 y su disponibilidad depende de sus propios servidores y de la conexión del dispositivo. Los títulos y textos recibidos se insertan como texto, y no se crea una fuente de medios Web Audio para las emisoras externas, para conservar su compatibilidad CORS. La aplicación no tiene servidor propio ni usa analítica.

## Seguridad y contribuciones

Las respuestas externas y el contenido introducido se incorporan al DOM como texto (`textContent`); los reproductores, identificadores y URL pasan validaciones antes de usarse. Los scripts de `js/` no generan marcado con `innerHTML`. Las imágenes usan texto alternativo decorativo vacío o etiquetas locales, y el título del reproductor de vídeo se asigna como propiedad DOM, no como HTML. Para desarrollar, reportar errores o informar de vulnerabilidades, consulta [CONTRIBUTING.md](./CONTRIBUTING.md) y [SECURITY.md](./SECURITY.md). El proyecto se distribuye bajo la [licencia MIT](./LICENSE).

## Enlaces, sincronización y datos locales

La navegación admite `#/inicio`, `#/musica`, `#/videos`, `#/deseos`, `#/tv`, `#/cuenta-atras`, `#/radio/<uuid>` y `#/video/<id>`. Los enlaces copiados de vídeo incluyen un prefijo de proveedor para distinguir YouTube (`yt~`) de Internet Archive (`ia~`). Al abrir un enlace de radio se consulta la emisora y se deja preparada para que la reproducción requiera una acción expresa.

El modo invitado mantiene temporalmente los cambios en memoria y evita escribirlos en `localStorage` durante la sesión. Al salir, los cambios temporales se descartan. El panel permite exportar e importar el esquema JSON v5 de DEL 27; las importaciones se validan y están limitadas a 1 MB. Se guardan localmente, entre otros datos, los favoritos, los deseos estructurados, los hitos personales, los ajustes de celebración, la última emisora, sus notas, la cola de vídeos y un historial de hasta diez vídeos vistos. Las pestañas abiertas sincronizan los cambios compatibles mediante `BroadcastChannel`. El estado temporal del modo invitado no se guarda.

Al recibir un enlace mediante la función Compartir del sistema, DEL 27 busca enlaces de vídeo admitidos en el contenido compartido, abre el reproductor dentro de Vídeos y elimina los parámetros recibidos de la barra de direcciones.

## Atajos de teclado

| Tecla | Acción |
| --- | --- |
| `F` | Lanzar fuegos artificiales |
| `Espacio` | Pausar o reanudar la música, cuando el foco no está en un campo de texto o control |
| `Escape` | Salir del Modo TV / Fiesta o cerrar el reproductor de vídeo |
| `C` | Activar o salir de Solo cuenta atrás |
| `M` | Abrir Música |
| `V` | Abrir Vídeos |
| `1`–`4` | Abrir Inicio, Música, Vídeos o Deseos |
| `←` / `→` y `↑` / `↓` | Desplazarse entre pestañas cuando una pestaña tiene el foco |
| `Inicio` / `Fin` | Ir a la primera o última pestaña enfocada |

La simulación se encuentra en el botón **Simular llegada de 2027** dentro del Modo Fiesta. No activa la marca persistente de la celebración real.

## Prueba local

Para que el manifiesto y el trabajador de servicio funcionen, sirve los archivos mediante HTTP en vez de abrir `index.html` directamente:

```bash
python3 -m http.server 8000
```

Abre `http://localhost:8000/` en el navegador. El trabajador de servicio se registra en localhost y en sitios servidos mediante HTTPS.

## Publicación en GitHub Pages

1. Coloca los archivos y carpetas del proyecto en la raíz del repositorio, conservando su estructura.
2. Publica la rama deseada en GitHub y abre la configuración del repositorio, sección **Páginas**.
3. En el método de publicación, selecciona **Implementar desde una rama**, elige la rama y la carpeta raíz (`/`), y guarda. Si GitHub muestra los nombres en inglés, estas opciones aparecen como «Pages» y «Deploy from a branch».
4. Espera a que finalice la publicación y abre la dirección que GitHub Pages muestra en esa sección.

La aplicación utiliza rutas relativas (`./`) para funcionar tanto en un dominio propio como en la dirección de proyecto [del27.urukais.com](https://del27.urukais.com/). La instalación PWA depende de que el navegador cumpla sus requisitos de instalación y de que la página se sirva por HTTPS o localhost.

El manifiesto incluye accesos directos a Inicio, Música en directo, Vídeos y Modo Fiesta. El trabajador de servicio usa caché primero para los recursos locales, Navigation Preload para navegaciones y stale-while-revalidate para las respuestas JSON de las APIs indicadas; no intercepta los streams de audio ni los reproductores de vídeo. Cuando hay una versión nueva esperando, se ofrece el botón **Nueva versión disponible → Recargar**; la aplicación solo activa esa versión tras la confirmación.

Las comprobaciones de integración continua validan los módulos JavaScript, los archivos JSON/XML, las rutas locales y posibles secretos con Gitleaks. El detalle de pruebas y el hook local opcional están en [CONTRIBUTING.md](./CONTRIBUTING.md).

![Icono PWA de DEL 27 en formato 192 × 192](./assets/icon-192.png)

La raíz también contiene `robots.txt` y `sitemap.xml` para los buscadores, `feed.xml` —un RSS estático con novedades resumidas desde `CHANGELOG.md`—, `.well-known/security.txt` para informar sobre seguridad y `.nojekyll` para que GitHub Pages sirva los archivos tal cual. El HTML incluye Navigation Preload cuando el navegador lo admite, metadatos sociales y datos estructurados para el evento, la organización y la persona autora.

## Calidad, seguridad y publicación

- **CSP activa** en `index.html`, sin scripts en línea ni librerías de interfaz.
- **Gitleaks** en CI y hook local `.git/hooks/pre-commit` (documentado en `CONTRIBUTING.md`). `.gitleaksignore` acota un único falso positivo (la clave local de `localStorage` para el diario en `js/noche.js`), sin desactivar reglas.
- **Workflows**: `Validaciones estáticas` (Gitleaks, `node --check`, JSON/XML/JSON-LD y rutas locales), `Lighthouse (informe)` y `pages build and deployment`.
- **Service Worker**: `del-27-v23-cont`, Navigation Preload, cache-first para recursos locales, stale-while-revalidate para APIs JSON, network-only para streams de radio y reproductores, `offline.html` y aviso «Nueva versión disponible → Recargar».
- **Dominio**: `CNAME` con `del27.urukais.com`, DNS OVH `CNAME del27 → urukaisk-maker.github.io.`, GitHub Pages desde `main / (root)` con **Enforce HTTPS**. `urukais.com` sigue siendo tu web principal y el enlace del pie.

## Estructura

- `index.html`: contenido, secciones, navegación y reproductores.
- `css/styles.css`: estilos adaptables, accesibilidad visual y animaciones.
- `js/app.js`: navegación, cuenta atrás, relojes, fuegos, Modo Fiesta, carrusel de efemérides y funciones PWA.
- `js/musica.js`: búsqueda con espera y caché en memoria, reproducción, historial local e intentos limitados de reconexión.
- `js/videos.js`: búsqueda en Internet Archive, miniaturas, filtros, paginación y validación de los reproductores.
- `js/state.js`: almacenamiento centralizado y validado, modo invitado, sincronización entre pestañas, deseos, hitos, cola e historial y exportación/importación de datos.
- `js/ui-nav.js`: botón Ir al inicio y cierre de modales pendientes.
- `css/ui-nav.css`: pulido responsive y safe-area.
- `js/noche.js`: diario, álbum, playlist y resumen de la noche (contadores nativos de uvas, brindis y fuegos).
- `CNAME`: dominio `del27.urukais.com`.
- `feed.xml`: RSS del proyecto.
- `sw.js`: caché `del-27-v23-cont`, Navigation Preload para navegaciones, estrategias de red, página de contingencia y activación controlada de actualizaciones.
- `offline.html`: página local en español para los casos en que falle una navegación sin conexión.
- `robots.txt`, `sitemap.xml`, `.well-known/security.txt` y `humans.txt`: directivas de indexación, mapa del sitio, política de seguridad y autoría/stack.
- `LICENSE`, `CONTRIBUTING.md` y `SECURITY.md`: licencia, guía de contribución y proceso de reporte responsable.
- `.github/`: formularios de issues, plantilla de pull request y responsable del código.
- `.nojekyll`: indica a GitHub Pages que publique los archivos estáticos directamente.
- `CHANGELOG.md`: historial de versiones del trabajador de servicio y funciones.
- `manifest.json`: metadatos de instalación, iconos, accesos directos, recepción y gestión preferente de enlaces compartidos.
- `feed.xml`: feed RSS estático con las novedades del proyecto.
- `assets/favicon.ico`: favicon multirresolución generado a partir de `assets/icon.svg`.
- `assets/icon.svg`, `assets/icon-192.png`, `assets/icon-512.png` y `assets/apple-touch-icon.png`: iconos de DEL 27.
- `assets/og-del27.svg` y `assets/og-del27.png`: imagen de presentación para redes sociales.
- `assets/hero-2027.svg` y `assets/hero-2027.png`: fondo futurista de la cabecera.
- `assets/radio-cover.svg` y `assets/radio-cover.png`: carátula de respaldo de la radio y de Media Session.
- `assets/video-fallback.svg` y `assets/video-fallback.png`: miniatura de respaldo para vídeos.
- `assets/offline-emblem.svg`: emblema vectorial para una futura página sin conexión.

No se incluye un generador de códigos QR: no se ha podido verificar el escaneo de un código generado en este entorno y DEL 27 evita mostrar una imagen QR no comprobada. El enlace se puede compartir o copiar desde el botón Compartir.

## Créditos

Manuel Casimiro Carrasco — Urukais KLick — https://urukais.com

Manuel Casimiro Carrasco ----Urukais KLick [urukais.com](https://urukais.com)

Autoría: Manuel Casimiro Carrasco · Marca: Urukais KLick · © 2027 · DEL 27
