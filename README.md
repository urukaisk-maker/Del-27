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
- Emisoras de radio en directo con búsqueda por nombre o país, géneros, filtro de emisoras en español y favoritos. El buscador espera 350 ms antes de consultar y reutiliza en memoria las consultas ya realizadas.
- Reproducción persistente de audio, con controles de pausa, parada y volumen, ecualizador animado en CSS e indicador «EN DIRECTO». La última emisora y hasta ocho emisoras escuchadas quedan guardadas localmente; se reanudan solo al pulsar un control.
- Reconexión automática de radio limitada a tres intentos, con esperas progresivas; una reproducción estable de 30 segundos restablece el contador.
- Búsqueda de vídeos de Internet Archive con categorías, favoritos, miniaturas con alternativa visual, paginación y filtros opcionales por idioma o año.
- Reproducción de enlaces o identificadores de YouTube mediante el dominio de privacidad mejorada `youtube-nocookie.com`.
- Validación de identificadores de Archive.org y de los 11 caracteres de YouTube antes de abrir reproductores; los iframes usan una política de referencia estricta y un entorno aislado compatible con la reproducción.
- Carrusel de hasta diez efemérides del día consultadas en Wikipedia en español, con contador, navegación y enlace seguro al artículo de cada hecho.
- Instalación como aplicación cuando el navegador ofrece esa opción, y función para compartir el enlace.
- Interfaz adaptable a móvil, tableta, ordenador y pantalla grande; respeta la preferencia de movimiento reducido.
- Navegación de pestañas accesible por teclado y lector de pantalla; la cuenta atrás anuncia cambios solo una vez por minuto y el reproductor modal mantiene y devuelve el foco.
- Favoritos guardados en el almacenamiento local del navegador. No se envían a un servidor de DEL 27.
- Caché local de la aplicación para facilitar el uso sin conexión. Las búsquedas y retransmisiones requieren conexión.

## APIs y servicios gratuitos

- **Radio Browser:** búsqueda de emisoras mediante sus servidores HTTPS `de1.api.radio-browser.info`, `nl1.api.radio-browser.info` y `at1.api.radio-browser.info`. Se priorizan emisoras en español y se muestran solo streams HTTPS activos.
- **Internet Archive:** búsqueda de vídeos en `archive.org/advancedsearch.php`, limitada a elementos del tipo `movies`. El filtro permite elegir resultados en español o de cualquier idioma y restringir por año; las páginas se cargan progresivamente.
- **Wikipedia en español:** efemérides del día mediante `es.wikipedia.org/api/rest_v1/feed/onthisday/events/`.
- **Reproductores integrados:** `archive.org/embed/` para vídeos de Internet Archive y `www.youtube-nocookie.com/embed/` para YouTube. No requieren una clave de API.

Estos servicios son externos a DEL 27 y su disponibilidad depende de sus propios servidores y de la conexión del dispositivo. Los títulos y textos recibidos se insertan como texto, y no se crea una fuente de medios Web Audio para las emisoras externas, para conservar su compatibilidad CORS.

## Atajos de teclado

| Tecla | Acción |
| --- | --- |
| `F` | Lanzar fuegos artificiales |
| `Espacio` | Pausar o reanudar la música, cuando el foco no está en un campo de texto o control |
| `Escape` | Salir del Modo TV / Fiesta o cerrar el reproductor de vídeo |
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

## Estructura

- `index.html`: contenido, secciones, navegación y reproductores.
- `css/styles.css`: estilos adaptables, accesibilidad visual y animaciones.
- `js/app.js`: navegación, cuenta atrás, relojes, fuegos, Modo Fiesta, carrusel de efemérides y funciones PWA.
- `js/musica.js`: búsqueda con espera y caché en memoria, reproducción, historial local e intentos limitados de reconexión.
- `js/videos.js`: búsqueda en Internet Archive, miniaturas, filtros, paginación y validación de los reproductores.
- `sw.js`: caché `del-27-v7`, estrategias de red y activación controlada de actualizaciones.
- `manifest.json`: metadatos de instalación, iconos y accesos directos de la PWA.
- `assets/icon.svg`, `assets/icon-192.png`, `assets/icon-512.png` y `assets/apple-touch-icon.png`: iconos de DEL 27.
- `assets/og-del27.svg` y `assets/og-del27.png`: imagen de presentación para redes sociales.

## Créditos

**Manuel Casimiro Carrasco — Urukais KLick — https://urukais.com**

Autoría: **Manuel Casimiro Carrasco**  
Marca: **Urukais KLick**  
Web: [https://urukais.com](https://urukais.com)  
© 2027 · DEL 27
