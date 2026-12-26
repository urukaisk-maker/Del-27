# Seguridad

## Alcance

DEL 27 es una aplicación estática: no tiene servidor propio, cuentas, base de datos ni servicio de autenticación. Sus datos personales se guardan localmente en el navegador cuando el Modo invitado está desactivado. La app consulta servicios externos documentados en el README, por lo que su disponibilidad y sus prácticas de privacidad dependen también de esos proveedores.

La ausencia de backend no elimina riesgos en el navegador, en las dependencias de terceros ya utilizadas por los servicios externos ni en la cadena de publicación de GitHub Pages.

## Cómo informar de una vulnerabilidad

No publiques detalles explotables, datos personales ni una prueba de concepto en una issue pública. Usa **Report a vulnerability** para enviar un aviso privado si la función está habilitada:

<https://github.com/urukaisk-maker/Del-27/security/advisories/new>

Puedes consultar la pestaña [Security del repositorio](https://github.com/urukaisk-maker/Del-27/security) para comprobar si el canal está disponible.

Si el reporte privado no está disponible, abre una issue solicitando un canal privado, sin incluir detalles técnicos sensibles hasta que el mantenedor te indique cómo comunicarlos. Incluye, cuando sea seguro, el alcance afectado, los pasos de reproducción y el impacto potencial.

## Secretos y datos

No subas nunca tokens, claves API, contraseñas, cookies, datos personales ni credenciales a issues, pull requests, archivos o historial Git. DEL 27 no necesita secretos de servidor para funcionar.
