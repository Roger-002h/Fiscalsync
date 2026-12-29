// enviar-documentacion/EnviarDocumentacion.js — modo Gestión
// Genera los anexos y libros que falten, arma un ZIP general y lo envía por WhatsApp.
(function () {
    var TIPOS = [
        ['ANEXO F07', 'debito', 'Crédito Fiscal — Anexo 1', function () { return debitoRecords; }],
        ['ANEXO F07', 'consumidor', 'Ventas Consumidor Final — Anexo 2', function () { return cfRecords; }],
        ['ANEXO F07', 'compras', 'Compras — Anexo 3', function () { return comprasRecords; }],
        ['ANEXO F07', 'percibido', 'IVA Percibido — Anexo 8', function () { return percibidoRecords; }],
        ['ANEXO F07', 'retenido', 'IVA Retenido — Anexo 7', function () { return retenidoRecords; }],
        ['ANEXO F07', 'anticipo', 'Anticipo a Cuenta — Anexo 6', function () { return anticipoRecords; }],
        ['ANEXO F07', 'excluido', 'Sujeto Excluido — Anexo 5', function () { return excluidoRecords; }],
        ['ANEXO F07', 'anulados', 'Documentos Anulados', function () { return anuladosRecords; }],
        ['ANEXO F14', 'f14', 'Retenciones F14', function () { return f14Records; }],
        ['ANEXOS ESPECIALES', 'quincena25', 'Quincena Veinticinco', function () { return quincena25Records; }],
        ['ANEXOS ESPECIALES', 'inventario', 'Inventario Físico (anual)'],
        ['LIBROS LEGALES', 'libro-compras', 'Libro de Compras', function () { return comprasRecords.concat(excluidoRecords); }, 'compras', renderLL('Compras')],
        ['LIBROS LEGALES', 'libro-cf', 'Ventas a Consumidor Final', function () { return cfRecords.concat(liquidacionLeerPeriodo()); }, 'cf', renderLL('Cf')],
        ['LIBROS LEGALES', 'libro-ccf', 'Ventas a Contribuyentes (CCF)', function () { return debitoRecords; }, 'ccf', renderLL('Ccf')]
    ];
    function renderLL(s) { return function () { window['renderLL' + s](); }; }

    var ocupado = false, res;

    function el(id) { return document.getElementById(id); }
    var CSS = '#envDocModal{position:fixed;inset:0;z-index:9000;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.72)}' +
        '#envDocModal .ed-caja{width:min(560px,92vw);max-height:88vh;overflow:auto;padding:24px;border-radius:16px;background:var(--rp-surface);color:var(--rp-text-heading);border:1px solid var(--rp-border-strong);font-size:13px}' +
        '#envDocModal .ed-titulo{font-size:16px;font-weight:700;margin-bottom:4px}' +
        '#envDocModal .ed-sub{color:var(--rp-text-secondary);font-size:12px}' +
        '#envDocModal .ed-card{margin-top:14px;padding:14px 16px;border:1px solid var(--rp-border-strong);border-radius:12px}' +
        '#envDocModal .ed-grupo{font-size:11px;font-weight:700;color:var(--rp-text-secondary);margin-bottom:6px}' +
        '#envDocModal .ed-fila{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:7px 0;cursor:pointer}' +
        '#envDocModal .ed-sw{appearance:none;flex:none;width:34px;height:18px;border-radius:9px;background:var(--rp-border-strong);position:relative;cursor:pointer;transition:background .2s}' +
        '#envDocModal .ed-sw:before{content:"";position:absolute;top:2px;left:2px;width:14px;height:14px;border-radius:50%;background:#fff;transition:left .2s}' +
        '#envDocModal .ed-sw:checked{background:var(--rp-accent)}#envDocModal .ed-sw:checked:before{left:18px}' +
        '#envDocModal .ed-campo{height:42px;border-radius:10px;border:1px solid var(--rp-border-strong);background:transparent;color:var(--rp-text-heading);font-size:14px;padding:0 14px;min-width:0}' +
        '#envDocModal button{margin:14px 8px 0 0;padding:9px 16px;border-radius:9px;border:1px solid var(--rp-border-strong);font-weight:600}' +
        '#envDocModal button.ed-wa{color:#22c55e;border-color:#22c55e}#envDocModal button:disabled{opacity:.4;cursor:default}' +
        '#envDocModal .ed-barra{height:8px;margin:16px 0 8px;border-radius:4px;background:var(--rp-border-strong);overflow:hidden}' +
        '#envDocModal .ed-barra div{height:100%;background:var(--rp-accent);transition:width .25s}' +
        '#envDocModal summary{cursor:pointer;padding:6px 0}';
    function ventana(html) {
        var m = el('envDocModal');
        if (!m) {
            m = document.createElement('div');
            m.id = 'envDocModal';
            document.body.appendChild(m);
        }
        m.innerHTML = '<style>' + CSS + '</style><div class="ed-caja">' + html + '</div>';
    }
    function boton(id, texto, clase) {
        return '<button id="' + id + '" class="' + (clase || '') + '">' + texto + '</button>';
    }
    function progreso(emp, i, fraccion) {
        var pct = Math.round((i + fraccion) / empresas.length * 100);
        ventana('<div class="ed-titulo">Preparando documentación</div><div class="ed-sub">Empresa ' + (i + 1) + ' de ' + empresas.length + '</div>' +
            '<div class="ed-card"><b>' + escHtml(emp.razon) + '</b><div class="ed-barra"><div style="width:' + pct + '%"></div></div>' +
            '<div class="ed-sub">' + pct + '% completado. Meses con datos: ' + res.meses + '</div></div>');
    }
    function cerrar() { var m = el('envDocModal'); if (m) m.remove(); }

    // Recibe cada archivo que la generación normal intenta guardar.
    async function procesar(doc, guardar) {
        var info = await window.fiscalAPI.envDocRuta({ tipo: doc.tipo, mes: doc.mes, empresa: doc.empresa, fileName: doc.fileName });
        if (info.error) throw new Error(info.error);
        var estado = 'existia';
        // El interruptor solo afecta a los PDF; los CSV existentes nunca se reemplazan.
        if (!info.existe || (doc.tipo === 'pdf' && res.regenerar)) {
            var r = await guardar();
            if (!r || !r.ok) throw new Error((r && r.error) || 'No se pudo guardar');
            info.path = r.path;
            estado = 'generado';
        }
        return { estado: estado, path: info.path };
    }

    function csv(tipo) {
        return new Promise(function (ok, mal) {
            var pendiente = null;
            window._csvGuardar = function (p) {
                pendiente = procesar({ tipo: 'csv', mes: p.mes, empresa: p.empresa, fileName: p.fileName },
                    function () { return window.fiscalAPI.saveExportFile(p); });
                return pendiente.then(function () { return { ok: true }; }, function (e) { return { error: e.message }; });
            };
            try { exportCSV(tipo); } catch (e) { return mal(e); }
            finally { window._csvGuardar = null; }
            if (pendiente) pendiente.then(ok, mal); else ok(null);
        });
    }

    function pdf(libro, firma) {
        return new Promise(function (ok, mal) {
            var limite = setTimeout(function () { window._pdfGuardar = null; mal(new Error('El PDF no respondió')); }, 60000);
            window._pdfGuardar = function (html, fileName, mes, empresa) {
                clearTimeout(limite);
                window._pdfGuardar = null;
                var p = procesar({ tipo: 'pdf', mes: mes, empresa: empresa, fileName: fileName },
                    function () { return window.fiscalAPI.saveLibroPdf(html, fileName, mes, empresa); });
                p.then(ok, mal);
                return p.then(function () { return { ok: true }; }, function (e) { return { error: e.message }; });
            };
            generarPDFLibro(libro, firma.nombre, firma.cargo || '', getFuenteImpresionGuardada());
        });
    }

    // Pide el firmante de una empresa sin firma guardada y lo recuerda.
    function pedirFirma(emp) {
        return new Promise(function (ok) {
            var campo = 'display:block;width:100%;margin-top:4px;background:transparent;border:1px solid var(--rp-border-strong);border-radius:6px;padding:6px 8px';
            ventana('<b>¿Quién firma los libros de ' + escHtml(emp.razon) + '?</b>' +
                '<label style="display:block;margin-top:12px">Nombre del firmante<input id="edFirmaNombre" style="' + campo + '"></label>' +
                '<label style="display:block;margin-top:8px">Cargo (opcional)<input id="edFirmaCargo" style="' + campo + '"></label>' +
                boton('edFirmaOk', 'Guardar y continuar') + boton('edFirmaNo', 'Omitir libros de esta empresa'));
            el('edFirmaNombre').focus();
            el('edFirmaOk').onclick = function () {
                var nombre = el('edFirmaNombre').value.trim(), cargo = el('edFirmaCargo').value.trim();
                if (!nombre) { el('edFirmaNombre').placeholder = 'Escribí el nombre'; el('edFirmaNombre').focus(); return; }
                saveFirmaConfig(nombre, cargo);
                ventana('Procesando ' + escHtml(emp.razon) + '…');
                ok({ nombre: nombre, cargo: cargo });
            };
            el('edFirmaNo').onclick = function () { ventana('Procesando ' + escHtml(emp.razon) + '…'); ok(null); };
        });
    }

    async function documento(t, emp, anio, mes) {
        var etiqueta = emp.razon + ', ' + (mes === null ? 'ejercicio ' + anio : MONTH_NAMES[mes] + ' ' + anio) + ': ' + t[2];
        try {
            var r = null;
            if (t[1] === 'inventario') r = await csv('inventario');
            else if (t[3]().length) {
                if (t[4]) {
                    var firma = getFirmaConfig();
                    if ((!firma || !firma.nombre) && !res.sinFirma[emp.id]) {
                        firma = await pedirFirma(emp);
                        if (!firma) res.sinFirma[emp.id] = true;
                    }
                    if (!firma || !firma.nombre) throw new Error('Omitido: sin firmante');
                    // Cuadro Resumen, igual que en la descarga individual (CF y CCF)
                    if (t[4] !== 'compras') {
                        el('firma_incluir_resumen').value = '1';
                        el('firma_resumen_libro').value = t[4];
                    }
                    t[5]();
                    r = await pdf(t[4], firma);
                } else r = await csv(t[1]);
            }
            if (!r) { res.sinDatos.push(etiqueta); return; }
            res[r.estado].push(etiqueta);
            if (r.estado === 'generado') res[t[4] ? 'libros' : 'anexos']++;
            var archivo = { tipo: t[1], path: r.path, carpeta: [emp.razon, String(anio), mes === null ? 'Anual' : MONTH_NAMES[mes]] };
            // En el ZIP, los libros legales van juntos por año, numerados para que queden en orden de mes.
            if (t[4]) {
                archivo.carpeta = [emp.razon, String(anio), 'Libros Legales', t[2]];
                archivo.nombre = String(mes + 1).padStart(2, '0') + '_' + r.path.split(/[\\/]/).pop();
            }
            res.archivos.push(archivo);
        } catch (e) { res.errores.push(etiqueta + ' (' + e.message + ')'); }
    }

    async function generar(regenerar) {
        if (ocupado) return;
        if (!window.fiscalAPI || !window.fiscalAPI.envDocRuta) { fsAlert('Reiniciá FiscalSync para usar esta función.'); return; }
        ocupado = true;
        res = { generado: [], existia: [], sinDatos: [], errores: [], archivos: [], anexos: 0, libros: 0, meses: 0, sinFirma: {}, regenerar: regenerar === true };
        var antes = { e: activeEmpresaId, m: currentMonth, y: currentYear, inv: inventarioAnio };
        var toast = window.showToast, campos = ['firma_incluir_resumen', 'firma_resumen_libro'].map(el), valores = campos.map(function (c) { return c.value; });
        toast('Revisando empresas y generando lo que falta…', 'info', { title: 'Enviar Documentación' });
        window.showToast = function () {};
        try {
            for (var i = 0; i < empresas.length; i++) {
                var emp = empresas[i];
                activeEmpresaId = emp.id;
                for (var y = 2015; y <= 2035; y++) {
                    progreso(emp, i, (y - 2015) / 21);
                    await new Promise(function (r) { setTimeout(r, 0); });
                    for (var m = 0; m < 12; m++) {
                        currentYear = y; currentMonth = m;
                        loadCurrentMonthData();
                        var hay = TIPOS.some(function (t) { return t[3] && t[3]().length; });
                        if (!hay) continue;
                        res.meses++;
                        for (var k = 0; k < TIPOS.length; k++) if (TIPOS[k][3]) await documento(TIPOS[k], emp, y, m);
                    }
                    inventarioAnio = y;
                    if (inventarioContar()) await documento(TIPOS[10], emp, y, null);
                }
            }
        } catch (e) {
            res.errores.push('Proceso interrumpido: ' + e.message);
        } finally {
            activeEmpresaId = antes.e; currentMonth = antes.m; currentYear = antes.y; inventarioAnio = antes.inv;
            resetInMemoryRecords(); loadCurrentMonthData(); if (antes.e) renderAllTables();
            campos.forEach(function (c, n) { c.value = valores[n]; });
            window.showToast = toast;
            ocupado = false;
        }
        showToast(res.errores.length ? 'Proceso terminado con observaciones' : 'Proceso terminado', res.errores.length ? 'warning' : 'success', { title: 'Enviar Documentación' });
        resumen();
    }

    function resumen() {
        function lista(titulo, a) {
            return '<details><summary>' + titulo + ': ' + a.length + '</summary><div style="padding:6px 14px">' + a.map(escHtml).join('<br>') + '</div></details>';
        }
        ventana('<div class="ed-titulo">Resultado</div><div class="ed-sub">Empresas: ' + empresas.length + '. Meses con datos: ' + res.meses +
            '. Anexos generados: ' + res.anexos + '. Libros generados: ' + res.libros + '.</div><div class="ed-card">' +
            lista('Generados', res.generado) + lista('Ya existían', res.existia) + lista('Sin información', res.sinDatos) + lista('Errores', res.errores) + '</div>' +
            (res.archivos.length ? boton('edSeguir', 'Elegir documentos') : '') + boton('edCerrar', 'Cerrar'));
        el('edCerrar').onclick = cerrar;
        if (el('edSeguir')) el('edSeguir').onclick = seleccion;
    }

    function fila(attr, texto) {
        return '<label class="ed-fila"><span>' + texto + '</span><input type="checkbox" class="ed-sw" ' + attr + ' checked></label>';
    }
    function formatoTel(v) {
        var d = v.replace(/\D/g, '');
        if (d.length > 8 && d.indexOf('503') === 0) d = d.slice(3);
        d = d.slice(0, 8);
        return d.length > 4 ? d.slice(0, 4) + '-' + d.slice(4) : d;
    }

    function seleccion() {
        var grupo = '', tarjetas = '';
        TIPOS.forEach(function (t) {
            var n = res.archivos.filter(function (a) { return a.tipo === t[1]; }).length;
            if (!n) return;
            if (grupo !== t[0]) {
                tarjetas += (grupo ? '</div>' : '') + '<div class="ed-card"><div class="ed-grupo">' + t[0] + '</div>';
                grupo = t[0];
            }
            tarjetas += fila('data-tipo="' + t[1] + '"', t[2] + ' <span class="ed-sub">(' + n + ')</span>');
        });
        if (grupo) tarjetas += '</div>';
        var numero = formatoTel(fsStore.getItem('fs_envdoc_wa') || '');
        ventana('<div class="ed-titulo">Enviar documentación</div><div class="ed-sub">Elegí qué incluir en el ZIP.</div>' +
            fila('id="edTodos"', '<b>Seleccionar todos</b>') + tarjetas +
            '<div class="ed-card"><div class="ed-grupo">TELÉFONO DEL DESTINATARIO</div><div style="display:flex;align-items:center;gap:8px">' +
            '<span class="ed-sub">+</span><input class="ed-campo" value="503" readonly tabindex="-1" style="width:64px;text-align:center;font-weight:700">' +
            '<input id="edNum" class="ed-campo" inputmode="numeric" placeholder="7000-0000" value="' + numero + '" style="flex:1"></div></div>' +
            boton('edEnviar', 'Enviar por WhatsApp', 'ed-wa') + boton('edCerrar', 'Cerrar'));
        var num = el('edNum'), todos = el('edTodos'), tipos = Array.from(document.querySelectorAll('[data-tipo]'));
        function validar() {
            el('edEnviar').disabled = num.value.length !== 9 || !tipos.some(function (c) { return c.checked; });
        }
        num.oninput = function () { num.value = formatoTel(num.value); validar(); };
        todos.onchange = function () { tipos.forEach(function (c) { c.checked = todos.checked; }); validar(); };
        tipos.forEach(function (c) {
            c.onchange = function () { todos.checked = tipos.every(function (x) { return x.checked; }); validar(); };
        });
        el('edCerrar').onclick = cerrar;
        el('edEnviar').onclick = enviar;
        validar();
    }

    async function enviar() {
        var tel = '503' + el('edNum').value.replace(/\D/g, '');
        var tipos = Array.from(document.querySelectorAll('[data-tipo]:checked')).map(function (c) { return c.dataset.tipo; });
        if (tel.length !== 11 || !tipos.length) return;
        fsStore.setItem('fs_envdoc_wa', tel);
        var boton_ = el('edEnviar');
        boton_.disabled = true;
        try {
            showToast('Creando el archivo ZIP…', 'info', { title: 'Enviar Documentación' });
            var zip = await window.fiscalAPI.envDocZip(res.archivos.filter(function (a) { return tipos.indexOf(a.tipo) !== -1; }));
            if (!zip || !zip.ok) throw new Error((zip && zip.error) || 'No se pudo crear el ZIP');
            showToast('ZIP creado correctamente', 'success', { title: 'Enviar Documentación' });
            showToast('Abriendo WhatsApp…', 'info', { title: 'Enviar Documentación' });
            var ref = 'envdoc_' + Date.now();
            if (typeof _feWaSuscribir === 'function') _feWaSuscribir(ref, function () { showToast('ZIP enviado', 'success'); });
            var wa = await window.fiscalAPI.abrirWhatsAppFE({ telefono: tel, mensaje: 'Documentación FiscalSync', archivos: [zip.path], ref: ref });
            if (!wa || wa.error) throw new Error((wa && wa.error) || 'No se pudo abrir WhatsApp');
            showToast(wa.copiados ? 'WhatsApp abierto. Revisá el adjunto y presioná Enter.' : 'WhatsApp abierto. Adjuntá el ZIP manualmente.', wa.copiados ? 'success' : 'warning', { title: 'Enviar Documentación' });
            cerrar();
            fsAlert('ZIP creado\n' + zip.path + (wa.copiados ? '\nPresioná Enter en WhatsApp para enviarlo.' : '\nAdjuntalo manualmente en WhatsApp.'));
        } catch (e) {
            boton_.disabled = false;
            showToast(e.message, 'error');
        }
    }

    window.abrirEnviarDocumentacion = function () {
        if (ocupado) return;
        ventana('<div class="ed-titulo">Enviar Documentación</div>' +
            '<div class="ed-sub">Se generará la documentación de todas las empresas. Los anexos CSV existentes no se tocan.</div>' +
            '<div class="ed-card"><label class="ed-fila"><span><b>Generar nuevamente todos los PDF</b><br>' +
            '<span class="ed-sub" id="edRegenerarAyuda"></span></span><input type="checkbox" class="ed-sw" id="edRegenerar" autocomplete="off"></label></div>' +
            boton('edIniciar', 'Continuar') + boton('edCerrar', 'Cancelar'));
        var sw = el('edRegenerar');
        function ayuda() {
            el('edRegenerarAyuda').textContent = sw.checked ? 'Se reemplazarán los PDF que ya existen.' : 'Solo se generarán los PDF que faltan.';
        }
        sw.onchange = ayuda;
        ayuda();
        el('edCerrar').onclick = cerrar;
        el('edIniciar').onclick = function () { generar(sw.checked); };
    };
})();
