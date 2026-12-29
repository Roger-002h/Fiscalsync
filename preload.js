const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('fiscalAPI', {
    buscarVentasZip: (params) => ipcRenderer.invoke('fe-ventas-buscar', params),
    generarVentasZip: (params) => ipcRenderer.invoke('fe-ventas-comprimir', params),
    guardarReporteCsv: (params) => ipcRenderer.invoke('fe-reportes-guardar-csv', params),
    guardarReportePdf: (params) => ipcRenderer.invoke('fe-reportes-guardar-pdf', params),

    // Abrir diálogo para seleccionar carpeta
    selectFolder: () => ipcRenderer.invoke('select-folder'),

    // Leer todos los archivos de una carpeta (retorna array de { name, ext })
    readFolder: (folderPath) => ipcRenderer.invoke('read-folder', folderPath),

    // Leer contenido de un archivo JSON
    readJson: (folderPath, fileName) => ipcRenderer.invoke('read-json', folderPath, fileName),

    // Abrir PDF con el visor predeterminado del sistema
    printPdf: (folderPath, fileName) => ipcRenderer.invoke('print-pdf', folderPath, fileName),

    // Imprimir PDF directamente sin abrir visor (impresora predeterminada)
    directPrint: (folderPath, fileName) => ipcRenderer.invoke('direct-print', folderPath, fileName),

    // Abrir diálogo nativo de impresión de Windows para elegir impresora — retorna { ok, printerName } o { canceled }
    // options: { grayscale: bool }
    directPrintDialog: (folderPath, fileName, options) => ipcRenderer.invoke('direct-print-dialog', folderPath, fileName, options),

    // Imprimir PDF en silencio en una impresora específica por nombre
    // options: { grayscale: bool }
    directPrintTo: (folderPath, fileName, printerName, options) => ipcRenderer.invoke('direct-print-to', folderPath, fileName, printerName, options),

    // ── CAMBIO 7: Almacenamiento en disco ──────────────────────────────
    // Leer todo el store desde disco (retorna JSON string o null)
    fsReadStore: () => ipcRenderer.invoke('fs-read-store'),

    // Escribir el store completo a disco (jsonStr = JSON string)
    fsWriteStore: (jsonStr) => ipcRenderer.invoke('fs-write-store', jsonStr),

    // Controles de ventana
    windowMinimize: () => ipcRenderer.invoke('window-minimize'),
    windowMaximize: () => ipcRenderer.invoke('window-maximize'),
    windowClose:    () => ipcRenderer.invoke('window-close'),

    // Verificar si el API está disponible (para detección en runtime)
    isElectron: true,

    // Guardar libro contable como PDF silencioso (sin diálogo)
    // htmlContent: HTML completo de la página del libro
    // fileName: nombre del archivo (sin extensión o con .pdf)
    // mes: mes/año del período (ej. "Julio 2026"), empresa: razón social de la empresa
    // Guarda automáticamente en Escritorio/FiscalSync - [Mes]/[Empresa]/<fileName>.pdf
    saveLibroPdf: (htmlContent, fileName, mes, empresa) => ipcRenderer.invoke('save-libro-pdf', { htmlContent, fileName, mes, empresa }),

    // Corrección 02 — Imprimir Libro Legal desde una BrowserWindow
    // independiente. Recibe el mismo snapshot HTML utilizado por
    // "Descargar PDF" y el tipo ("compras"|"cf"|"ccf").
    printLibroHtml: (htmlContent, tipo) => ipcRenderer.invoke('print-libro-html', { htmlContent, tipo }),

    // ── Exportación automática organizada por mes y empresa ──────────────
    // Guarda cualquier archivo exportado (CSV, XLS, JSON, etc.) directamente en
    // Escritorio/FiscalSync - [Mes]/[Empresa]/<fileName> sin mostrar ningún diálogo.
    // params: { mes, empresa, fileName, content, encoding }
    envDocRuta: (params) => ipcRenderer.invoke('envdoc-ruta', params),
    envDocZip: (entradas) => ipcRenderer.invoke('envdoc-zip', entradas),
    saveExportFile: (params) => ipcRenderer.invoke('save-export-file', params),

    // ── CAMBIO 9: Verificación de Estado DGII ──────────────────────────
    // Consulta el estado oficial de un DTE en el Ministerio de Hacienda
    // (fechaGeneracion formato "YYYY-MM-DD", codigoGeneracion = UUID del DTE)
    // slot: número de carril (0, 1, 2…) — permite correr varias consultas en
    // paralelo, cada una con su propia ventana oculta e independiente. Si se
    // omite, se usa el carril 0 (comportamiento secuencial de siempre).
    // Retorna { estado, textoOriginal } o { estado:'ERROR', error }
    verificarEstadoDTE: (fechaGeneracion, codigoGeneracion, slot) =>
        ipcRenderer.invoke('verificar-dte-mh', fechaGeneracion, codigoGeneracion, slot),

    // Cancela un lote de verificación en curso
    cancelarVerificacionDTE: () => ipcRenderer.invoke('cancelar-verificacion-dte'),

    // Cierra las ventanas ocultas del pool de consulta DGII al terminar un
    // lote completo (sin cancelar nada). Se vuelven a crear automáticamente
    // la próxima vez que se inicie una verificación.
    cerrarVentanasDTE: () => ipcRenderer.invoke('cerrar-ventanas-dte'),

    // AGREGADO — Indicador visual de reintento (Cambio 01). ARREGLO 02: desde
    // esta corrección, main.js YA NO reintenta ningún documento de forma
    // inmediata dentro de 'verificar-dte-mh' (ver comentario en main.js), así
    // que ya no emite 'dgii-reintento' en el flujo normal — el reintento
    // ahora es un turno más de la cola real, y es el propio renderer
    // (index.html/correrColaSecuencial) quien sabe, sin necesidad de ningún
    // aviso IPC adicional, cuándo un documento que está procesando es en
    // realidad su reintento. Se deja este canal expuesto tal cual, sin
    // eliminarlo, únicamente por compatibilidad — no se crea ningún evento
    // nuevo (ver ARREGLO 02, punto 18: "no crear eventos innecesarios si
    // puede reutilizarse la infraestructura existente").
    onReintentoDTE: (callback) => ipcRenderer.on('dgii-reintento', (event, data) => callback(data)),

    // AGREGADO — Detección de "Hacienda no disponible" (punto 24 de la
    // notificación persistente): main.js dispara 'dgii-hacienda-no-disponible'
    // cuando varios documentos SEGUIDOS fallan incluso después de su propio
    // reintento automático (ver 'verificar-dte-mh' en main.js), y
    // 'dgii-hacienda-disponible' cuando la pausa respetuosa termina y el
    // proceso continúa solo. No participan en ninguna decisión de negocio:
    // son puramente informativos para que la interfaz refleje el estado real.
    onHaciendaNoDisponible: (callback) => ipcRenderer.on('dgii-hacienda-no-disponible', (event, data) => callback(data)),
    onHaciendaDisponible: (callback) => ipcRenderer.on('dgii-hacienda-disponible', (event, data) => callback(data)),

    // Reinicia el flag de cancelación antes de iniciar un nuevo lote
    resetCancelacionDTE: () => ipcRenderer.invoke('reset-cancelacion-dte'),

    // ── Auto-actualizaciones (GitHub Releases) ─────────────────────────
    // Busca si hay una versión nueva; si la hay, la descarga sola en segundo plano
    checkForUpdates: () => ipcRenderer.invoke('check-for-updates'),

    // Devuelve la versión instalada actualmente (fuente: app.getVersion())
    abrirWhatsAppFE: (params) => ipcRenderer.invoke('fe-whatsapp-abrir', params),
    onWhatsAppProgreso: (callback) => ipcRenderer.on('fe-whatsapp-progreso', (event, data) => callback(data)),
    getRenombrarDte: () => ipcRenderer.invoke('fe-get-renombrar-dte'),
    setRenombrarDte: (enabled) => ipcRenderer.invoke('fe-set-renombrar-dte', enabled),
    getUpdateConfig: () => ipcRenderer.invoke('get-update-config'),
    setAutoUpdate: (enabled) => ipcRenderer.invoke('set-auto-update', enabled),
    getPendingWhatsNew: () => ipcRenderer.invoke('get-pending-whats-new'),
    clearPendingWhatsNew: () => ipcRenderer.invoke('clear-pending-whats-new'),
    getAppVersion: () => ipcRenderer.invoke('get-app-version'),

    // Instala la actualización ya descargada y reinicia la app
    installUpdate: () => ipcRenderer.invoke('install-update'),

    // Escucha el estado del proceso: { status: 'checking'|'available'|'not-available'
    //   |'downloading'|'downloaded'|'error', version, percent, message }
    onUpdateStatus: (callback) => ipcRenderer.on('update-status', (event, data) => callback(data)),

    // ── Configuración de rutas de exportación (Cambio 03) ──────────────
    // Devuelve { ok, config: { csvPath, pdfPath } } — null en un campo = usa el Escritorio (default)
    getExportConfig: () => ipcRenderer.invoke('get-export-config'),

    // Guarda una o ambas rutas. Parámetros opcionales: { csvPath, pdfPath }
    setExportConfig: (cfg) => ipcRenderer.invoke('set-export-config', cfg),

    // Restablece ambas rutas al valor por defecto (Escritorio)
    resetExportConfig: () => ipcRenderer.invoke('reset-export-config'),

    // ── Configuración de impresión de Libros Legales (Cambio 04) ───────
    // Devuelve { ok, config: { compras:{...}, cf:{...}, ccf:{...} }, defaults: {...} }
    getPrintConfig: () => ipcRenderer.invoke('get-print-config'),

    // Guarda la config de UN libro. tipo: 'compras'|'cf'|'ccf'
    setPrintConfig: (tipo, config) => ipcRenderer.invoke('set-print-config', { tipo, config }),

    // Restaura UN libro a los valores originales del programa
    resetPrintConfig: (tipo) => ipcRenderer.invoke('reset-print-config', { tipo }),

    // ── Corrección 04: Facturación Electrónica — JSON/PDF en Gestión ───
    // El renderer llama esto al entrar a Facturación Electrónica y cada vez
    // que el usuario cambia el "Mes de trabajo", para que las próximas
    // descargas (JSON automático y PDF de la pestaña nueva de Hacienda) se
    // guarden en Gestión → [Mes] → [Empresa] → Facturacion.
    // params: { empresaId, mesLabel, empresaNombre }
    setFacturacionContext: (params) => ipcRenderer.invoke('fe-set-context', params),

    // cb(info) — info: { ok, state, ext, path } — se dispara cuando main.js
    // termina de guardar un JSON o PDF de Facturación Electrónica en su
    // carpeta correspondiente (ver evento 'fe-descarga-completada' en main.js)
    onFacturacionDescarga: (callback) => ipcRenderer.on('fe-descarga-completada', (event, data) => callback(data)),

    // AGREGADO NUEVO (Agregado 01 — Atajo Ctrl+B para búsqueda rápida de
    // clientes): cb() se dispara cuando main.js detecta Ctrl+B presionado
    // DENTRO del <webview> de Facturación Electrónica (ver
    // contents.on('before-input-event', …) en 'did-attach-webview',
    // dentro de main.js) — ese es el único lugar donde se puede
    // interceptar esa tecla, ya que el foco normalmente está dentro del
    // portal de Hacienda, un WebContents aparte del de esta ventana.
    onAtajoBusquedaRapidaFE: (callback) => ipcRenderer.on('fe-atajo-busqueda-rapida', () => callback()),

    // ── Implementación 02 — Facturación Electrónica: Clientes ──────────
    // Lista de clientes para autocompletar los formularios del portal de
    // Hacienda (independiente del catálogo de Clientes de Gestión/Escaneo
    // QR). Persistida en disco, un archivo por empresa (ver main.js).
    // Devuelve/recibe: { ok, clientes } | { error }
    leerClientesFE: (empresaId) => ipcRenderer.invoke('fe-clientes-leer', { empresaId }),

    // clientes: array completo (ya con la alta/edición/borrado aplicados)
    guardarClientesFE: (empresaId, clientes) => ipcRenderer.invoke('fe-clientes-guardar', { empresaId, clientes }),

    // Abre diálogo nativo para elegir un .csv; se agrega a lo ya existente.
    // Devuelve { ok, clientes, agregados } | { canceled: true } | { error }
    importarClientesFE: (empresaId) => ipcRenderer.invoke('fe-clientes-importar-csv', { empresaId }),

    // Abre diálogo nativo para elegir dónde guardar el .csv exportado.
    // Devuelve { ok, path } | { canceled: true } | { error }
    exportarClientesFE: (empresaId, empresaNombre) => ipcRenderer.invoke('fe-clientes-exportar-csv', { empresaId, empresaNombre })
});

// ── CAMBIO 01: Escaneo de Documentos Físicos vía QR ─────────────────
contextBridge.exposeInMainWorld('qrScan', {

    // Inicia el módulo: levanta el servidor local y genera el QR de vinculación.
    // proveedores: array del catálogo de la empresa activa (lo lee el renderer con loadProveedores()).
    // clientes: array del catálogo de clientes de la empresa activa (loadClientes()) — usado por
    // el flujo de Ventas — Crédito Fiscal.
    // clasifLabels: mapa {valor: etiqueta} de la clasificación configurada para Proveedores (CLASIF_LABELS),
    // solo para que el teléfono pueda MOSTRAR la clasificación con el mismo texto que usa el programa.
    // sectorLabels / costoLabels (Cambio 01 — ampliación): mismos mapas {valor: etiqueta} para Sector
    // (SECTOR_LABELS) y Tipo de Costo/Gasto (COSTO_LABELS), para que el teléfono pueda mostrar y editar
    // la clasificación COMPLETA del proveedor con el mismo texto que usa el programa. Opcionales — si se
    // omiten, el teléfono simplemente no podrá mostrar esas dos etiquetas (no rompe nada existente).
    // Devuelve { ok, qrDataUrl, ip, port, error }
    // Corrección: recibe UN SOLO objeto { proveedores, clientes, empresaNombre,
    // clasifLabels, sectorLabels, costoLabels }, tal como lo llama index.html y
    // tal como lo espera el handler 'iniciar-qr-scan' en main.js. Antes esta
    // función esperaba argumentos posicionales sueltos, así que al llamarla con
    // un objeto único, todo el objeto caía en 'proveedores' y el resto
    // (incluido empresaNombre) llegaba como undefined — por eso nunca aparecía
    // el nombre de la empresa en el teléfono.
    iniciar: (params) => ipcRenderer.invoke('iniciar-qr-scan', params),

    // Detiene el servidor y cierra cualquier sesión activa con el teléfono
    detener: () => ipcRenderer.invoke('detener-qr-scan'),

    // Reenvía un catálogo de proveedores actualizado al teléfono (si cambió mientras el módulo está abierto)
    actualizarCatalogo: (proveedores) => ipcRenderer.invoke('qr-actualizar-catalogo', proveedores),

    // Cambio 02 — Sincroniza con el proceso principal la configuración de
    // "Tipos de Documento Permitidos" (Admin → Escaneo QR), para que
    // main.js pueda bloquear ahí mismo un documento no permitido antes de
    // reenviarlo a la pantalla de la PC. tipos: { compras:[...], cf:[...],
    // ccf:[...], retencion:[...] } — mismo formato que devuelve
    // qrScanTiposLoad() en index.html.
    actualizarTiposPermitidos: (tipos) => ipcRenderer.invoke('qr-actualizar-tipos-permitidos', tipos),

    // Reenvía un catálogo de clientes actualizado al teléfono (si cambió mientras el módulo está abierto)
    actualizarClientes: (clientes) => ipcRenderer.invoke('qr-actualizar-clientes', clientes),

    // CAMBIO — Actualización dinámica de empresa: se llama cada vez que el
    // usuario entra a una empresa (o cambia de una a otra) mientras el
    // módulo de escaneo sigue abierto/minimizado, para refrescar en el
    // teléfono el nombre de la empresa activa + sus catálogos/etiquetas,
    // sin cerrar ni volver a abrir el módulo. Mismo payload que iniciar().
    // params: { proveedores, clientes, empresaNombre, clasifLabels, sectorLabels, costoLabels }
    actualizarEmpresaActiva: (params) => ipcRenderer.invoke('qr-actualizar-empresa-activa', params),

    // Cambio 01 (Escaneo de Documentos — control desde la PC): ordena al
    // teléfono conectado qué tipo de documento escanear a continuación
    // ('compras'|'cf'|'ccf'|'retencion'|'excluido'). El teléfono abre la
    // cámara de inmediato al recibir la orden — ya no elige nada por su
    // cuenta. Si el teléfono todavía no está conectado, la orden queda
    // guardada en el proceso principal y se reenvía sola en cuanto se
    // empareje. Devuelve { ok, conectado, error? }.
    ordenarEscaneo: (libro) => ipcRenderer.invoke('qr-ordenar-escaneo', libro),

    // cb(data) — data: { conectado: true|false } — se dispara cuando el teléfono se conecta o se desconecta
    onEstadoConexion: (cb) => ipcRenderer.on('qr-estado-conexion', (event, data) => cb(data)),

    // Cambio 03 (gestión trasladada a la computadora): estos 5 eventos ya NO
    // traen proveedor/cliente/"exenta" elegidos en el teléfono — solo el
    // resultado de la consulta pública del Ministerio (fecha, código de
    // generación, montos, estado, tipo de documento mapeado). Es tarea del
    // renderer (index.html) mostrar el documento, dejar que el usuario
    // seleccione o agregue el proveedor/cliente en la propia PC y confirmar
    // antes de registrarlo en el anexo correspondiente.
    // cb(combinado) — listo para revisar/completar en "Nuevo Registro — Compras"
    onDocumentoEscaneado: (cb) => ipcRenderer.on('qr-documento-escaneado', (event, data) => cb(data)),

    // cb(combinado) — listo para revisar/completar en el Libro de Ventas —
    // Consumidor Final (Anexo 2)
    onDocumentoEscaneadoCF: (cb) => ipcRenderer.on('qr-documento-escaneado-cf', (event, data) => cb(data)),

    // cb(combinado) — listo para revisar/completar (incluyendo cliente) en el
    // Libro de Ventas — Crédito Fiscal (Anexo 1)
    onDocumentoEscaneadoCCF: (cb) => ipcRenderer.on('qr-documento-escaneado-ccf', (event, data) => cb(data)),

    // cb(combinado) — listo para revisar/completar en el Libro de Retenciones
    // de IVA (Anexo 7).
    onDocumentoEscaneadoRetencion: (cb) => ipcRenderer.on('qr-documento-escaneado-retencion', (event, data) => cb(data)),

    // cb(combinado) — listo para revisar/completar (incluyendo el Sujeto
    // Excluido — NIT/DUI y nombre no vienen en la consulta pública, se
    // eligen/agregan en la PC) en el Libro de Compras a Sujetos Excluidos
    // (Anexo 5).
    onDocumentoEscaneadoExcluido: (cb) => ipcRenderer.on('qr-documento-escaneado-excluido', (event, data) => cb(data)),

    // cb(proveedor) — proveedor nuevo creado desde el teléfono, para registrar
    // con autoRegistrarProveedor() en el catálogo real del renderer
    onProveedorNuevo: (cb) => ipcRenderer.on('qr-proveedor-nuevo', (event, data) => cb(data)),

    // Cambio 01 (ampliación): cb(proveedorEditado) — un proveedor YA EXISTENTE del
    // catálogo fue editado desde el teléfono (nombre, NIT, NRC, DUI y/o clasificación
    // completa). proveedorEditado: { nitOriginal, nit, nrc, dui, nombre, clasif, sector, tipoCosto }.
    // El renderer debe localizarlo por nitOriginal y actualizarlo con la MISMA
    // estructura que usa el catálogo de Proveedores del escritorio.
    onProveedorEditado: (cb) => ipcRenderer.on('qr-proveedor-editado', (event, data) => cb(data)),

    // Cambio 01 (ampliación): cb(clienteEditado) — un cliente YA EXISTENTE del
    // catálogo fue editado desde el teléfono (flujo Ventas — Crédito Fiscal).
    // clienteEditado: { nitOriginal, nit, nrc, nombre, tipoOp, tipoIng }.
    // El renderer debe localizarlo por nitOriginal y actualizarlo con la MISMA
    // estructura que usa el catálogo de Clientes del escritorio.
    onClienteEditado: (cb) => ipcRenderer.on('qr-cliente-editado', (event, data) => cb(data)),

    // cb(cliente) — cliente nuevo creado desde el teléfono (flujo Crédito Fiscal),
    // para registrar con autoRegistrarCliente() en el catálogo real del renderer
    onClienteNuevo: (cb) => ipcRenderer.on('qr-cliente-nuevo', (event, data) => cb(data)),

    // Corrección Bug 01: le permite al renderer corregir, en el teléfono, el
    // mensaje de resultado de un documento escaneado — se usa cuando el
    // renderer detecta que el documento YA estaba registrado en el libro
    // (por cualquier vía) y por lo tanto no lo guardó, para que el teléfono
    // deje de mostrar el mensaje genérico de "cargado" enviado antes de esa
    // verificación. resultado: { ok: false, mensaje: 'Documento ya procesado.' }
    reportarResultado: (resultado) => ipcRenderer.invoke('qr-reportar-resultado', resultado),

    // Cambio 05 (Resumen de Escaneo en el teléfono — Modo Admin): reenvía al
    // teléfono conectado el documento ya consultado en Hacienda (libro +
    // combinado) para que complete ahí el Resumen (proveedor/cliente, tipo
    // de documento, monto, exenta, bien/servicio) — se usa solo cuando
    // Admin tiene configurado "Resumen en celular" (ver
    // resumenEscaneoModoLoad() en index.html). Devuelve
    // { ok, conectado, error? }.
    enviarResumenCelular: (libro, combinado) => ipcRenderer.invoke('qr-enviar-resumen-celular', { libro, combinado }),

    // cb(payload) — payload: { libro, combinado, campos, sel }. El usuario
    // completó y envió el Resumen desde el teléfono; el renderer debe
    // guardar el registro con la MISMA lógica que usa qrDocEnviar() en la
    // PC (ver _guardarRegistroEscaneo / _procesarResumenCompletadoCelular
    // en index.html).
    onResumenCompletadoCelular: (cb) => ipcRenderer.on('qr-resumen-completado', (event, data) => cb(data)),

    // Limpia los listeners registrados arriba (llamar al cerrar el módulo, para no acumular)
    removerListeners: () => {
        ipcRenderer.removeAllListeners('qr-estado-conexion');
        ipcRenderer.removeAllListeners('qr-documento-escaneado');
        ipcRenderer.removeAllListeners('qr-documento-escaneado-cf');
        ipcRenderer.removeAllListeners('qr-documento-escaneado-ccf');
        ipcRenderer.removeAllListeners('qr-documento-escaneado-retencion');
        ipcRenderer.removeAllListeners('qr-documento-escaneado-excluido');
        ipcRenderer.removeAllListeners('qr-proveedor-nuevo');
        ipcRenderer.removeAllListeners('qr-proveedor-editado');
        ipcRenderer.removeAllListeners('qr-cliente-editado');
        ipcRenderer.removeAllListeners('qr-cliente-nuevo');
        ipcRenderer.removeAllListeners('qr-resumen-completado');
    }
});

// ── electronAPI — usado por el módulo de Correos DTE ──
// Se expone por separado para compatibilidad con el módulo de correos
// que detecta window.electronAPI.sendEmail, selectFolder, readFolder
contextBridge.exposeInMainWorld('electronAPI', {
    listarDocumentosCorreoFE: (params) => ipcRenderer.invoke('fe-correos-listar-documentos', params),

    // Enviar correo vía nodemailer (main process) — equivalente al VBA CDO SMTP 465 SSL
    sendEmail: (data) => ipcRenderer.invoke('send-email', data),

    // Seleccionar carpeta (reutiliza el handler existente 'select-folder')
    selectFolder: () => ipcRenderer.invoke('select-folder'),

    // Leer archivos de una carpeta (reutiliza el handler existente 'read-folder')
    readFolder: (folderPath) => ipcRenderer.invoke('read-folder', folderPath),

    // Leer contenido de un JSON vía IPC (para _correosProcessarArchivosElectron)
    readJson: (folderPath, fileName) => ipcRenderer.invoke('read-json', folderPath, fileName),

    // Seleccionar carpeta y devolver todas las rutas absolutas de JSONs (recursivo)
    selectFolderJsons: () => ipcRenderer.invoke('select-folder-jsons'),

    // ── Implementación 01 — Correos DTE: búsqueda alternativa de PDF/JSON ──
    // Antes de adjuntar, resuelve la ruta real de cada archivo: usa
    // doc.pdfPath/doc.jsonPath si existen; si no, busca en la carpeta de
    // Facturación Electrónica de la empresa/mes usando el Código de
    // Generación (misma estructura de carpetas ya existente, ver
    // _feGetFacturacionDir en main.js). No copia ni mueve archivos.
    // params: { pdfPath, jsonPath, mesLabel, empresaNombre, codigoBase }
    // Devuelve { ok, pdfPath, pdfOrigen, jsonPath, jsonOrigen } | { error }
    resolverAdjuntosCorreo: (params) => ipcRenderer.invoke('fe-resolver-adjuntos-correo', params),

    isElectron: true
});
