## Novedades de la versión 1.42.0

### Nuevas funciones
- Reportes DTE: nuevo apartado en Facturación Electrónica para generar anexos CSV y reportes PDF, descargar los PDF y JSON de ventas en un ZIP y enviar documentación por correo o WhatsApp.
- Envío por WhatsApp de los documentos, además del correo.
- Envíos: búsqueda de documentos, sincronización con la carpeta, envío de pendientes y borrado del historial.
- Renombrar documentos DTE: nuevo interruptor en Administración → Sistema. Al activarlo, el PDF y el JSON de los documentos que descargues a partir de ese momento se guardan con un nombre corto (por ejemplo, "DTE-14-000000000000002"). Viene desactivado.
- Actualización automática: nuevo interruptor en Administración → Sistema. Viene desactivado.
- Ventana de novedades al abrir el programa después de una actualización.

### Mejoras
- Se quitó el selector de mes de Facturación Electrónica: cada documento se guarda en la carpeta del mes según su fecha de emisión. Gestión conserva su selector de mes.
- Las ventas emitidas se registran en Gestión en el mes que corresponde a su fecha de emisión.
- Al usar {MES} en el detalle, se abre una ventana para elegir el mes.
- En Clientes, cuando no hay tipo de documento se muestra "-- Seleccione --".
- El botón "Correo" de Facturación Electrónica ahora se llama "Envíos".

### Mejoras internas
- La estructura de carpetas se mantiene. Los documentos que ya tenías guardados no se renombran.
