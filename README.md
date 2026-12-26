# DEL 27 — Bienvenida 2027

Aplicación web estática y PWA para celebrar la llegada de 2027. Está hecha con HTML, CSS y JavaScript nativos, sin frameworks ni servidor propio, y utiliza rutas relativas para publicarse en GitHub Pages.

## Enlaces del proyecto

- Repositorio: [urukaisk-maker/Del-27](https://github.com/urukaisk-maker/Del-27)
- Aplicación publicada: [urukaisk-maker.github.io/Del-27](https://urukaisk-maker.github.io/Del-27/)

## Funciones

- Cuenta atrás en vivo hasta el 1 de enero de 2027 y celebración cuando llega el año.
- Cuenta atrás con animación de volteo por dígito; la llegada se celebra una sola vez y queda registrada con `yaCelebrado2027`.
- Simulación de la llegada disponible en Modo Fiesta para probar destello, confeti, fuegos y mensaje sin esperar a 2027.
- Campanadas sintetizadas opcionales mediante Web Audio. Permanecen apagadas hasta que se activan expresamente; no hay reproducción automática ni archivos de audio externos.
- Relojes de Tokio, Sídney, Madrid, Londres, Nueva York y Ciudad de México.
- Fuegos artificiales animados y Modo TV / Fiesta, con pantalla completa y bloqueo de pantalla cuando el navegador lo permite.
- Paletas Naranja Clásico, Neón Lava y Dorado 27; en Fiesta, chispas ambientales ligeras y fuegos suaves, desactivados con `prefers-reduced-motion`.
- Vistas Solo cuenta atrás y Solo audio para móvil; el salvapantallas automático muestra una vista limpia tras dos minutos sin interacción en Modo Fiesta.
- Cuenta final visible de 10 a 1 y campanada sintetizada opcional. El sonido solo funciona después de activar expresamente las campanadas.
- Emisoras de radio en directo con búsqueda por nombre o país, géneros, filtro de emisoras en español y favoritos. El buscador espera 350 ms antes de consultar y reutiliza en memoria las consultas ya realizadas.
- Reproducción persistente de audio, con controles de pausa, parada y volumen, ecualizador visual CSS de diez barras e indicador «EN DIRECTO». El ecualizador responde al estado y al volumen, pero no analiza el sonido: los streams externos no siempre permiten CORS y se evita silenciarlos.
- La última emisora y hasta ocho emisoras escuchadas quedan guardadas localmente; se reanudan solo al pulsar un control. Las estadísticas locales cuentan emisoras únicas, vídeos abiertos y países; el número de deseos refleja los deseos conservados.
- Integración con Media Session para mostrar la emisora, su país y género, y ofrecer controles de reproducción desde el sistema. Usa el logotipo HTTPS de la emisora si es válido y la carátula DEL 27 como alternativa.
- Reconexión automática de radio limitada a tres intentos, con esperas progresivas; una reproducción estable de 30 segundos restablece el contador.
- Búsqueda de vídeos de Internet Archive con categorías, favoritos, miniaturas con alternativa visual, paginación y filtros opcionales por idioma o año.
- Acción Seguir viendo para el último vídeo de Internet Archive y una cola local de reproducción que permite añadir, quitar y avanzar vídeos.
- Reproducción de enlaces o identificadores de YouTube mediante el dominio de privacidad mejorada `youtube-nocookie.com`.
- Validación de identificadores de Archive.org y de los 11 caracteres de YouTube antes de abrir reproductores; los iframes usan una política de referencia estricta y un entorno aislado compatible con la reproducción.
- Carrusel de hasta diez efemérides del día consultadas en Wikipedia en español, con contador, navegación y enlace seguro al artículo de cada hecho.
- Instalación como aplicación cuando el navegador ofrece esa opción, y función para compartir el enlace.
- Interfaz adaptable a móvil, tableta, ordenador y pantalla grande; respeta la preferencia de movimiento reducido.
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

## APIs y servicios gratuitos

- **Radio Browser:** búsqueda de emisoras mediante sus servidores HTTPS `de1.api.radio-browser.info`, `nl1.api.radio-browser.info` y `at1.api.radio-browser.info`. Se priorizan emisoras en español y se muestran solo streams HTTPS activos.
- **Internet Archive:** búsqueda de vídeos en `archive.org/advancedsearch.php`, limitada a elementos del tipo `movies`. El filtro permite elegir resultados en español o de cualquier idioma y restringir por año; las páginas se cargan progresivamente.
- **Wikipedia en español:** efemérides del día mediante `es.wikipedia.org/api/rest_v1/feed/onthisday/events/`.
- **Reproductores integrados:** `archive.org/embed/` para vídeos de Internet Archive y `www.youtube-nocookie.com/embed/` para YouTube. No requieren una clave de API.

Estos servicios son externos a DEL 27 y su disponibilidad depende de sus propios servidores y de la conexión del dispositivo. Los títulos y textos recibidos se insertan como texto, y no se crea una fuente de medios Web Audio para las emisoras externas, para conservar su compatibilidad CORS. La aplicación no tiene servidor propio ni usa analítica.

## Enlaces, sincronización y datos locales

La navegación admite `#/inicio`, `#/musica`, `#/videos`, `#/deseos`, `#/tv`, `#/cuenta-atras`, `#/radio/<uuid>` y `#/video/<id>`. Los enlaces copiados de vídeo incluyen un prefijo de proveedor para distinguir YouTube (`yt~`) de Internet Archive (`ia~`). Al abrir un enlace de radio se consulta la emisora y se deja preparada para que la reproducción requiera una acción expresa.

El modo invitado mantiene temporalmente los cambios en memoria y evita escribirlos en `localStorage` durante la sesión. El panel permite exportar e importar el esquema JSON versionado de DEL 27; las importaciones se validan y están limitadas a 1 MB. Las pestañas abiertas sincronizan los cambios compatibles. El estado temporal del modo invitado no se guarda.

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

La aplicación utiliza rutas relativas (`./`) para funcionar tanto en un dominio propio como en la dirección de proyecto [urukaisk-maker.github.io/Del-27](https://urukaisk-maker.github.io/Del-27/). La instalación PWA depende de que el navegador cumpla sus requisitos de instalación y de que la página se sirva por HTTPS o localhost.

El manifiesto incluye accesos directos a Inicio, Música en directo, Vídeos y Modo Fiesta. El trabajador de servicio usa caché primero para los recursos locales, stale-while-revalidate para las respuestas JSON de las APIs indicadas y no intercepta los streams de audio ni los reproductores de vídeo. Cuando hay una versión nueva esperando, se ofrece el botón **Nueva versión disponible → Recargar**; la aplicación solo activa esa versión tras la confirmación.

La raíz también contiene `robots.txt` y `sitemap.xml` para los buscadores, `.well-known/security.txt` para informar sobre seguridad y `.nojekyll` para que GitHub Pages sirva los archivos tal cual.

## Estructura

- `index.html`: contenido, secciones, navegación y reproductores.
- `css/styles.css`: estilos adaptables, accesibilidad visual y animaciones.
- `js/app.js`: navegación, cuenta atrás, relojes, fuegos, Modo Fiesta, carrusel de efemérides y funciones PWA.
- `js/musica.js`: búsqueda con espera y caché en memoria, reproducción, historial local e intentos limitados de reconexión.
- `js/videos.js`: búsqueda en Internet Archive, miniaturas, filtros, paginación y validación de los reproductores.
- `js/state.js`: almacenamiento centralizado y validado, modo invitado, sincronización entre pestañas y exportación/importación de datos.
- `sw.js`: caché `del-27-v12`, estrategias de red, página de contingencia y activación controlada de actualizaciones.
- `offline.html`: página local en español para los casos en que falle una navegación sin conexión.
- `robots.txt`, `sitemap.xml` y `.well-known/security.txt`: directivas de indexación, mapa del sitio y política de seguridad.
- `.nojekyll`: indica a GitHub Pages que publique los archivos estáticos directamente.
- `CHANGELOG.md`: historial de versiones del trabajador de servicio y funciones.
- `manifest.json`: metadatos de instalación, iconos, accesos directos y recepción de vídeos compartidos.
- `assets/icon.svg`, `assets/icon-192.png`, `assets/icon-512.png` y `assets/apple-touch-icon.png`: iconos de DEL 27.
- `assets/og-del27.svg` y `assets/og-del27.png`: imagen de presentación para redes sociales.
- `assets/hero-2027.svg` y `assets/hero-2027.png`: fondo futurista de la cabecera.
- `assets/radio-cover.svg` y `assets/radio-cover.png`: carátula de respaldo de la radio y de Media Session.
- `assets/video-fallback.svg` y `assets/video-fallback.png`: miniatura de respaldo para vídeos.
- `assets/offline-emblem.svg`: emblema vectorial para una futura página sin conexión.

No se incluye un generador de códigos QR: no se ha podido verificar el escaneo de un código generado en este entorno y DEL 27 evita mostrar una imagen QR no comprobada. El enlace se puede compartir o copiar desde el botón Compartir.

## Créditos

**Manuel Casimiro Carrasco — Urukais KLick — https://urukais.com**

Autoría: **Manuel Casimiro Carrasco**  
Marca: **Urukais KLick**  
Web: [https://urukais.com](https://urukais.com)  
© 2027 · DEL 27
