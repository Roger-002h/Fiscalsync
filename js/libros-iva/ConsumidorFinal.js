// libros-iva/ConsumidorFinal.js
// Extraído automáticamente de index.html (FiscalSync) — Fase 2.
// No se modificó ninguna línea de lógica: es exactamente el código original,
// solo reordenado por módulo.



    // Combina el resultado de la consulta pública + si la venta es exenta o
    // no (elegido en el teléfono), y GUARDA DIRECTO el registro en el Libro
    // de Ventas — Consumidor Final (Anexo 2), sin abrir el modal "Nuevo
    // Registro — Consumidor Final". Mapeo (ver detalle acordado):
    //   Tipo de DTE (Factura/Nota de Crédito) -> Tipo de Documento (01/05)
    //   Fecha y Hora de Generación             -> Fecha de Emisión
    //   Número de Control                      -> N° Resolución, Control Interno DEL y AL
    //   Sello de Recepción                     -> Serie de Documento
    //   Código de Generación                   -> N° Documento DEL y AL
    //   Monto Total de la Operación            -> Ventas Gravadas Locales (o Ventas
    //                                              Exentas si el usuario marcó "exenta"
    //                                              en el teléfono antes de enviar)
    // Cambio 03: ya no se guarda automáticamente ni se decide "exenta" en el
    // teléfono. Se abre el modal "Nuevo Registro — Consumidor Final" con los
    // datos del documento precargados (el monto se coloca por defecto en
    // "Ventas Gravadas" — si la venta escaneada era exenta, el usuario mueve
    // el monto al campo "Exentas" del propio modal antes de confirmar, tal
    // como ya lo haría con un registro manual). El usuario confirma con el
    // mismo botón "Guardar" del modal.
    // Corrección 01: ya no se abre el modal "Nuevo Registro — Consumidor
    // Final" — se abre la pantalla independiente "Documentos Escaneados".
    function _autocompletarVentaCFDesdeQR(combinado) {
        if (!combinado) return;
        if (_rechazarEscaneoSinEmpresaActiva()) return;

        // Corrección Bug 01 (se mantiene): mismo criterio que en Compras.
        var _dupPeriodoCf = _codigoGenYaExisteEnLibro('cf', normalizeUUID(combinado.codGen || ''), cfRecords);
        if (_dupPeriodoCf) {
            showToast('Documento ya procesado.', 'error');
            if (window.qrScan && window.qrScan.reportarResultado) {
                window.qrScan.reportarResultado({ ok: false, mensaje: 'Documento ya procesado.' });
            }
            return;
        }

        // Cambio 03 — Control de tipos de documento permitidos por módulo.
        if (!qrScanTipoPermitido('cf', combinado.tipoDteTexto)) {
            var _msgTipoCf = 'Este tipo de documento (' + (combinado.tipoDteTexto || combinado.tipoDocMapeado) + ') no está permitido para escaneo en Ventas — Consumidor Final — revísalo en Admin › Escaneo QR.';
            showToast(_msgTipoCf, 'error');
            if (window.qrScan && window.qrScan.reportarResultado) {
                window.qrScan.reportarResultado({ ok: false, mensaje: _msgTipoCf });
            }
            return;
        }

        // Cambio 05 — Modo Admin "Resumen de Escaneo": en la PC
        // (comportamiento de siempre) o en el teléfono vinculado.
        if (resumenEscaneoModoLoad() === 'celular') {
            _enviarResumenACelular('cf', combinado);
        } else {
            openQrDocModal('cf', combinado);
        }
    }

    // ══════════════════════════════════════════════════════════════════
    // AGREGADO — COMPROBANTES DE LIQUIDACIÓN (Libro de Ventas a Consumidor Final)
    //
    // Lista MANUAL, separada de cfRecords, guardada por empresa + periodo
    // (año/mes) en la clave  fs_liq_v<APP_VERSION>_<empresaId>_<año>_<mes>
    // (mismo formato de periodo que monthKey() en core/periodo.js).
    //
    //  - NO se guarda dentro de fs_data_v…, por lo que ninguna exportación,
    //    anexo, importación ni cálculo de totales (calcularTotalesCf) la ve.
    //  - Solo la lee el Libro Legal de CF (renderLLCf en LibrosLegales.js) y
    //    el backup/restauración (BackupRestore.js, prefijo fs_liq_v).
    //  - Siempre se lee directo de fsStore según empresa/mes activos, por lo
    //    que no depende de loadCurrentMonthData() ni del cambio de periodo.
    //
    // Reutiliza: fsStore, fsConfirm, showToast, escHtml, formatFecha, fMoney,
    // _cerrarModalAnimado, MONTH_NAMES, activeEmpresaId, currentYear/Month.
    // ══════════════════════════════════════════════════════════════════
    var liquidacionRecords = [];

    function liquidacionKey(empId, anio, mes) {
        return 'fs_liq_v' + APP_VERSION + '_' + empId + '_' + anio + '_' + String(mes).padStart(2, '0');
    }

    // Lee la lista del periodo activo (sin tocar liquidacionRecords).
    function liquidacionLeerPeriodo() {
        if (!activeEmpresaId) return [];
        var raw = fsStore.getItem(liquidacionKey(activeEmpresaId, currentYear, currentMonth));
        if (!raw) return [];
        try { var d = JSON.parse(raw); return Array.isArray(d) ? d : []; } catch (e) { return []; }
    }

    function liquidacionCargar() { liquidacionRecords = liquidacionLeerPeriodo(); }

    function liquidacionGuardar() {
        if (!activeEmpresaId) return;
        try { fsStore.setItem(liquidacionKey(activeEmpresaId, currentYear, currentMonth), JSON.stringify(liquidacionRecords)); }
        catch (e) { console.warn('No se pudieron guardar los comprobantes de liquidación', e); }
    }

    // Suma de montos (redondeada a centavos) de una lista de comprobantes.
    function liquidacionTotal(lista) {
        var t = 0;
        (lista || []).forEach(function(l) { t += (Number(l.monto) || 0); });
        return Math.round(t * 100) / 100;
    }

    function _liqResetForm() {
        document.getElementById('liq_editIndex').value = '-1';
        ['liq_fecha', 'liq_ctrl_del', 'liq_ctrl_al', 'liq_monto'].forEach(function(id) {
            document.getElementById(id).value = '';
        });
        document.getElementById('liq_ctrl_al').dataset.auto = '';
        document.getElementById('liquidacionFormTitle').innerText = 'Nuevo comprobante';
        document.getElementById('liquidacionBtnGuardar').innerText = 'Agregar comprobante';
        document.getElementById('liquidacionBtnCancelarEdicion').style.display = 'none';
    }

    // Control Interno AL se completa solo con el valor de DEL mientras el usuario
    // no lo haya modificado a mano (dataset.auto guarda el último valor automático).
    function liqSincronizarAl() {
        var del = document.getElementById('liq_ctrl_del');
        var al  = document.getElementById('liq_ctrl_al');
        if (!del || !al) return;
        if (al.value === '' || al.value === (al.dataset.auto || '')) {
            al.value = del.value;
            al.dataset.auto = del.value;
        }
    }

    function openLiquidacionModal() {
        if (!activeEmpresaId) { showToast('No hay una empresa activa seleccionada', 'error'); return; }
        liquidacionCargar();
        _liqResetForm();
        document.getElementById('liquidacionPeriodoLabel').innerText = MONTH_NAMES[currentMonth] + ' ' + currentYear;
        renderLiquidacionTable();
        var m = document.getElementById('liquidacionModalForm');
        m.style.display = 'flex';
        m.classList.add('modal-open');
        lucide.createIcons();
    }

    function closeLiquidacionModal() { _cerrarModalAnimado('liquidacionModalForm'); }

    function renderLiquidacionTable() {
        var tbody = document.getElementById('liquidacionTableBody');
        if (!tbody) return;
        tbody.innerHTML = '';
        var filas = liquidacionRecords.map(function(r, i) { return { r: r, i: i }; })
            .sort(function(a, b) { return (a.r.fecha || '').localeCompare(b.r.fecha || ''); });

        if (!filas.length) {
            tbody.innerHTML = '<tr><td colspan="5" class="px-4 py-6 text-xs text-center text-zinc-600">Sin comprobantes de liquidación en este periodo</td></tr>';
        }
        filas.forEach(function(o) {
            var r = o.r;
            var tr = document.createElement('tr');
            tr.className = 'border-b border-zinc-900/50 hover:bg-white/5 transition-colors';
            tr.innerHTML =
                '<td class="px-4 py-3 text-xs">' + formatFecha(r.fecha) + '</td>' +
                '<td class="px-4 py-3 text-xs font-mono whitespace-nowrap">' + escHtml(r.ctrlDel || '—') + '</td>' +
                '<td class="px-4 py-3 text-xs font-mono whitespace-nowrap">' + escHtml(r.ctrlAl || '—') + '</td>' +
                '<td class="px-4 py-3 text-xs text-right font-bold text-white">' + fMoney(r.monto || 0) + '</td>' +
                '<td class="px-4 py-3 text-xs"><div class="flex gap-2">' +
                '<button onclick="editLiquidacionRecord(' + o.i + ')" class="p-1.5 hover:text-blue-500 transition" title="Editar"><i data-lucide="edit-3" class="w-4"></i></button>' +
                '<button onclick="deleteLiquidacionRecord(' + o.i + ')" class="p-1.5 hover:text-red-500 transition" title="Eliminar"><i data-lucide="trash-2" class="w-4"></i></button>' +
                '</div></td>';
            tbody.appendChild(tr);
        });
        var tot = document.getElementById('liquidacionTotalLabel');
        if (tot) tot.innerText = fMoney(liquidacionTotal(liquidacionRecords));
        var cnt = document.getElementById('liquidacionCountLabel');
        if (cnt) cnt.innerText = liquidacionRecords.length + (liquidacionRecords.length === 1 ? ' comprobante' : ' comprobantes');
        lucide.createIcons();
    }

    function saveLiquidacionRecord() {
        if (!activeEmpresaId) { showToast('No hay una empresa activa seleccionada', 'error'); return; }
        var s = function(id) { return document.getElementById(id).value.trim(); };
        var fecha = s('liq_fecha');
        if (!fecha) { showToast('Indica la fecha de emisión', 'error'); return; }
        var monto = parseFloat(s('liq_monto').replace(',', '.'));
        if (isNaN(monto) || monto <= 0) { showToast('Indica un monto mayor que 0', 'error'); return; }
        monto = Math.round(monto * 100) / 100;

        var r = {
            fecha: fecha,
            ctrlDel: s('liq_ctrl_del'),
            ctrlAl: s('liq_ctrl_al'),
            monto: monto
        };

        var idx = parseInt(document.getElementById('liq_editIndex').value, 10);
        if (idx >= 0 && liquidacionRecords[idx]) {
            liquidacionRecords[idx] = r;
            showToast('Comprobante actualizado', 'success');
        } else {
            liquidacionRecords.push(r);
            showToast('Comprobante agregado', 'success');
        }
        liquidacionGuardar();
        _liqResetForm();
        renderLiquidacionTable();
    }

    function editLiquidacionRecord(index) {
        var r = liquidacionRecords[index];
        if (!r) return;
        document.getElementById('liq_editIndex').value = index;
        document.getElementById('liq_fecha').value      = r.fecha || '';
        document.getElementById('liq_ctrl_del').value   = r.ctrlDel || '';
        document.getElementById('liq_ctrl_al').value    = r.ctrlAl || '';
        // Si AL coincide con DEL, sigue acompañando a DEL; si fue distinto, se respeta.
        document.getElementById('liq_ctrl_al').dataset.auto = (r.ctrlAl && r.ctrlAl === r.ctrlDel) ? r.ctrlAl : '';
        document.getElementById('liq_monto').value      = (Number(r.monto) || 0).toFixed(2);
        document.getElementById('liquidacionFormTitle').innerText = 'Editar comprobante';
        document.getElementById('liquidacionBtnGuardar').innerText = 'Guardar cambios';
        document.getElementById('liquidacionBtnCancelarEdicion').style.display = '';
    }

    function deleteLiquidacionRecord(index) {
        fsConfirm('¿Desea eliminar este comprobante de liquidación?', function() {
            liquidacionRecords.splice(index, 1);
            liquidacionGuardar();
            _liqResetForm();
            renderLiquidacionTable();
        });
    }

    // ══════════════════════════════════════════════════════════════════
    // AGREGADO — Menú "Agregar" de Libros IVA / Ventas Consumidor Final
    // Un solo botón (#btnAgregarCf) que despliega #cfAddMenu con dos
    // opciones: "Agregar documento" (openCfModal) y "Agregar comprobante de
    // liquidación" (openLiquidacionModal). Se cierra al elegir una opción
    // (clic dentro del menú), al hacer clic fuera o con Escape.
    // Reutiliza las clases CSS existentes .hdr-actions-wrap / .hdr-dropdown.
    // ══════════════════════════════════════════════════════════════════
    var _cfAddMenuTimer = null;

    function toggleCfAddMenu(ev) {
        if (ev) ev.stopPropagation();
        var menu = document.getElementById('cfAddMenu');
        var btn  = document.getElementById('btnAgregarCf');
        if (!menu) return;
        if (menu.classList.contains('open')) { closeCfAddMenu(); return; }
        clearTimeout(_cfAddMenuTimer);
        menu.classList.remove('closing');
        menu.classList.add('open');
        if (btn) btn.setAttribute('aria-expanded', 'true');
    }

    // Cierre animado: "closing" mantiene el menú visible mientras corre la
    // animación de salida (0.15s, ver CSS #cfAddMenu.closing) y luego se quita.
    function closeCfAddMenu() {
        var menu = document.getElementById('cfAddMenu');
        var btn  = document.getElementById('btnAgregarCf');
        if (btn) btn.setAttribute('aria-expanded', 'false');
        if (!menu || !menu.classList.contains('open')) return;
        menu.classList.remove('open');
        menu.classList.add('closing');
        clearTimeout(_cfAddMenuTimer);
        _cfAddMenuTimer = setTimeout(function() { menu.classList.remove('closing'); }, 150);
    }

    document.addEventListener('click', function(e) {
        var wrap = document.getElementById('cfAddMenuWrap');
        if (wrap && !wrap.contains(e.target)) closeCfAddMenu();
    });
    document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape') closeCfAddMenu();
    });
