/**
 * Capa Vista (MVC): gestiona el renderizado del DOM, formularios, modales,
 * mensajes de error, confirmaciones y notificaciones toast.
 */
class Vista {
  constructor() {
    // Referencias principales del DOM
    this.pantallaCarga = document.getElementById('pantalla-carga');
    this.textoCarga = document.getElementById('texto-carga');

    this.sidebar = document.getElementById('sidebar');
    this.sidebarBackdrop = document.getElementById('sidebar-backdrop');
    this.btnAbrirMenu = document.getElementById('btn-abrir-menu');
    this.btnCerrarMenu = document.getElementById('btn-cerrar-menu');

    this.navItems = document.querySelectorAll('.nav-item[data-vista]');
    this.badges = {
      clientes: document.getElementById('badge-clientes'),
      proveedores: document.getElementById('badge-proveedores'),
      productos: document.getElementById('badge-productos'),
      ventas: document.getElementById('badge-ventas')
    };

    this.btnCargarEjemplo = document.getElementById('btn-cargar-ejemplo');
    this.btnExportarBd = document.getElementById('btn-exportar-bd');
    this.btnReiniciarBd = document.getElementById('btn-reiniciar-bd');

    this.dbStatusDot = document.getElementById('db-status-dot');
    this.dbStatusTexto = document.getElementById('db-status-texto');

    this.tituloVista = document.getElementById('titulo-vista');
    this.subtituloVista = document.getElementById('subtitulo-vista');
    this.topbarAcciones = document.getElementById('topbar-acciones');
    this.contenidoPrincipal = document.getElementById('contenido-principal');

    // Modal de formulario
    this.modalFormulario = document.getElementById('modal-formulario');
    this.modalTitulo = document.getElementById('modal-titulo');
    this.formCrud = document.getElementById('form-crud');
    this.formErrorGeneral = document.getElementById('form-error-general');
    this.formCampos = document.getElementById('form-campos');
    this.btnCerrarModal = document.getElementById('btn-cerrar-modal');
    this.btnCancelarModal = document.getElementById('btn-cancelar-modal');
    this.btnGuardarModal = document.getElementById('btn-guardar-modal');

    // Modal de confirmación
    this.modalConfirmacion = document.getElementById('modal-confirmacion');
    this.confirmTitulo = document.getElementById('confirm-titulo');
    this.confirmMensaje = document.getElementById('confirm-mensaje');
    this.confirmNota = document.getElementById('confirm-nota');
    this.btnCerrarConfirm = document.getElementById('btn-cerrar-confirm');
    this.btnCancelarConfirm = document.getElementById('btn-cancelar-confirm');
    this.btnAceptarConfirm = document.getElementById('btn-aceptar-confirm');

    this.toastContainer = document.getElementById('toast-container');

    this.callbackConfirmacion = null;

    // Configuración descriptiva de cada vista
    this.configVistas = {
      dashboard: {
        titulo: 'Panel de control',
        subtitulo: 'Resumen general de clientes, proveedores, productos y ventas'
      },
      clientes: {
        titulo: 'Gestión de Clientes',
        subtitulo: 'Crea, consulta, actualiza y elimina registros de la tabla clientes',
        botonNuevo: 'Nuevo cliente',
        placeholderBuscar: 'Buscar por ID, nombre, correo o teléfono...'
      },
      proveedores: {
        titulo: 'Gestión de Proveedores',
        subtitulo: 'Administra el catálogo de proveedores vinculados a tus productos',
        botonNuevo: 'Nuevo proveedor',
        placeholderBuscar: 'Buscar por ID, nombre o teléfono...'
      },
      productos: {
        titulo: 'Gestión de Productos',
        subtitulo: 'Control de catálogo, precios, stock disponible y proveedor asignado',
        botonNuevo: 'Nuevo producto',
        placeholderBuscar: 'Buscar por ID, producto o proveedor...'
      },
      ventas: {
        titulo: 'Gestión de Ventas',
        subtitulo: 'Registro histórico de ventas vinculadas a clientes y productos',
        botonNuevo: 'Nueva venta',
        placeholderBuscar: 'Buscar por ID, fecha, cliente o producto...'
      }
    };
  }

  /* ========================================================================
     UTILIDADES DE FORMATO Y SEGURIDAD
     ======================================================================== */

  escaparHTML(valor) {
    if (valor === null || valor === undefined) return '';
    return String(valor)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  formatearMoneda(numero) {
    const val = Number(numero || 0);
    return new Intl.NumberFormat('es-ES', {
      style: 'currency',
      currency: 'EUR',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(val);
  }

  formatearEntero(numero) {
    return new Intl.NumberFormat('es-ES').format(Number(numero || 0));
  }

  formatearFecha(fechaSQL) {
    if (!fechaSQL) return '—';
    const match = String(fechaSQL).match(
      /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?$/
    );
    if (!match) return this.escaparHTML(fechaSQL);
    return `${match[3]}/${match[2]}/${match[1]} ${match[4]}:${match[5]}`;
  }

  fechaParaInput(fechaSQL) {
    if (!fechaSQL) return this.ahoraParaInput();
    const match = String(fechaSQL).match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})/);
    if (!match) return this.ahoraParaInput();
    return `${match[1]}T${match[2]}`;
  }

  ahoraParaInput() {
    const ahora = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${ahora.getFullYear()}-${pad(ahora.getMonth() + 1)}-${pad(ahora.getDate())}T${pad(
      ahora.getHours()
    )}:${pad(ahora.getMinutes())}`;
  }

  /* ========================================================================
     ESTADO GENERAL DE LA INTERFAZ
     ======================================================================== */

  ocultarPantallaCarga() {
    this.pantallaCarga.hidden = true;
  }

  mostrarErrorCarga(mensaje) {
    this.pantallaCarga.innerHTML = `
      <div class="loading-card">
        <div class="confirm-icon" style="margin: 0 auto 0.75rem; width: 48px; height: 48px;">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="10"></circle>
            <line x1="12" y1="8" x2="12" y2="12"></line>
            <line x1="12" y1="16" x2="12.01" y2="16"></line>
          </svg>
        </div>
        <h2>Error al iniciar la aplicación</h2>
        <p>${this.escaparHTML(mensaje)}</p>
        <button type="button" class="btn btn-primary" style="margin-top: 1.25rem;" onclick="window.location.reload()">
          Reintentar
        </button>
      </div>
    `;
  }

  actualizarEstadoPersistencia(modo) {
    if (modo === 'IndexedDB') {
      this.dbStatusDot.classList.remove('warning');
      this.dbStatusTexto.textContent = 'IndexedDB activo';
    } else {
      this.dbStatusDot.classList.add('warning');
      this.dbStatusTexto.textContent = modo;
    }
  }

  actualizarContadoresSidebar(contadores) {
    this.badges.clientes.textContent = contadores.clientes;
    this.badges.proveedores.textContent = contadores.proveedores;
    this.badges.productos.textContent = contadores.productos;
    this.badges.ventas.textContent = contadores.ventas;
  }

  marcarNavActiva(vista) {
    this.navItems.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.vista === vista);
    });

    const cfg = this.configVistas[vista] || this.configVistas.dashboard;
    this.tituloVista.textContent = cfg.titulo;
    this.subtituloVista.textContent = cfg.subtitulo;
  }

  abrirMenuMovil() {
    this.sidebar.classList.add('open');
    this.sidebarBackdrop.classList.add('open');
  }

  cerrarMenuMovil() {
    this.sidebar.classList.remove('open');
    this.sidebarBackdrop.classList.remove('open');
  }

  /* ========================================================================
     RENDERIZADO: PANEL DE CONTROL (DASHBOARD)
     ======================================================================== */

  renderizarDashboard(stats) {
    this.topbarAcciones.innerHTML = `
      <button type="button" class="btn btn-secondary" data-accion="nuevo" data-entidad="clientes">
        ${this.iconoPlus()} Cliente
      </button>
      <button type="button" class="btn btn-secondary" data-accion="nuevo" data-entidad="productos">
        ${this.iconoPlus()} Producto
      </button>
      <button type="button" class="btn btn-primary" data-accion="nuevo" data-entidad="ventas">
        ${this.iconoPlus()} Nueva venta
      </button>
    `;

    const sinDatos =
      stats.totalClientes === 0 &&
      stats.totalProveedores === 0 &&
      stats.totalProductos === 0 &&
      stats.totalVentas === 0;

    const bannerBienvenida = sinDatos
      ? `
        <section class="welcome-banner">
          <div>
            <h3>Tu base de datos SQLite está lista y vacía</h3>
            <p>Empieza creando tus propios registros desde el menú lateral o carga un conjunto de datos de prueba en un clic.</p>
          </div>
          <button type="button" class="btn btn-light" data-accion="cargar-ejemplo">
            Cargar datos de ejemplo
          </button>
        </section>
      `
      : '';

    const filasVentas =
      stats.ventasRecientes.length > 0
        ? stats.ventasRecientes
            .map(
              (v) => `
              <tr>
                <td class="col-id">#${v.id}</td>
                <td>
                  <span class="cell-primary">${this.escaparHTML(v.producto_nombre)}</span>
                  <span class="cell-secondary">${this.escaparHTML(v.cliente_nombre)}</span>
                </td>
                <td>${this.formatearFecha(v.fecha_venta)}</td>
                <td class="col-num">${this.formatearEntero(v.cantidad)}</td>
                <td class="col-num font-semibold">${this.formatearMoneda(v.total)}</td>
              </tr>
            `
            )
            .join('')
        : `
          <tr>
            <td colspan="5">
              <div class="empty-state" style="padding: 2rem 1rem;">
                <p style="margin-bottom: 0;">Todavía no hay ventas registradas.</p>
              </div>
            </td>
          </tr>
        `;

    const filasBajoStock =
      stats.productosBajoStock.length > 0
        ? stats.productosBajoStock
            .map((p) => {
              const badgeClase =
                Number(p.unidades_disponibles) === 0 ? 'badge-danger' : 'badge-warning';
              const badgeTexto =
                Number(p.unidades_disponibles) === 0
                  ? 'Sin stock'
                  : `${p.unidades_disponibles} uds.`;
              return `
                <tr>
                  <td>
                    <span class="cell-primary">${this.escaparHTML(p.nombre)}</span>
                    <span class="cell-secondary">${this.escaparHTML(p.proveedor_nombre)}</span>
                  </td>
                  <td class="col-num">${this.formatearMoneda(p.precio)}</td>
                  <td class="col-num">
                    <span class="badge ${badgeClase}">${badgeTexto}</span>
                  </td>
                </tr>
              `;
            })
            .join('')
        : `
          <tr>
            <td colspan="3">
              <div class="empty-state" style="padding: 2rem 1rem;">
                <p style="margin-bottom: 0;">${
                  stats.totalProductos === 0
                    ? 'Aún no hay productos registrados.'
                    : 'Todos los productos tienen stock suficiente (> 5 uds.).'
                }</p>
              </div>
            </td>
          </tr>
        `;

    this.contenidoPrincipal.innerHTML = `
      ${bannerBienvenida}

      <section class="stats-grid" aria-label="Estadísticas generales">
        <article class="stat-card" data-ir-vista="clientes">
          <div class="stat-card-top">
            <div>
              <div class="stat-label">Clientes</div>
              <div class="stat-value">${this.formatearEntero(stats.totalClientes)}</div>
            </div>
            <div class="stat-icon stat-icon-indigo" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                <circle cx="9" cy="7" r="4"></circle>
                <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
                <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
              </svg>
            </div>
          </div>
          <div class="stat-footer">
            <span>Tabla clientes</span>
            <strong>Gestionar →</strong>
          </div>
        </article>

        <article class="stat-card" data-ir-vista="proveedores">
          <div class="stat-card-top">
            <div>
              <div class="stat-label">Proveedores</div>
              <div class="stat-value">${this.formatearEntero(stats.totalProveedores)}</div>
            </div>
            <div class="stat-icon stat-icon-amber" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <rect x="1" y="3" width="15" height="13" rx="1"></rect>
                <polygon points="16 8 20 8 23 11 23 16 16 16 16 8"></polygon>
                <circle cx="5.5" cy="18.5" r="2.5"></circle>
                <circle cx="18.5" cy="18.5" r="2.5"></circle>
              </svg>
            </div>
          </div>
          <div class="stat-footer">
            <span>Tabla proveedores</span>
            <strong>Gestionar →</strong>
          </div>
        </article>

        <article class="stat-card" data-ir-vista="productos">
          <div class="stat-card-top">
            <div>
              <div class="stat-label">Productos</div>
              <div class="stat-value">${this.formatearEntero(stats.totalProductos)}</div>
            </div>
            <div class="stat-icon stat-icon-sky" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path>
                <polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline>
                <line x1="12" y1="22.08" x2="12" y2="12"></line>
              </svg>
            </div>
          </div>
          <div class="stat-footer">
            <span>Stock total: <strong>${this.formatearEntero(stats.unidadesTotales)} uds.</strong></span>
            <strong>${this.formatearMoneda(stats.valorInventario)}</strong>
          </div>
        </article>

        <article class="stat-card" data-ir-vista="ventas">
          <div class="stat-card-top">
            <div>
              <div class="stat-label">Ingresos por Ventas</div>
              <div class="stat-value">${this.formatearMoneda(stats.ingresosTotales)}</div>
            </div>
            <div class="stat-icon stat-icon-emerald" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <line x1="12" y1="1" x2="12" y2="23"></line>
                <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path>
              </svg>
            </div>
          </div>
          <div class="stat-footer">
            <span>${this.formatearEntero(stats.totalVentas)} operaciones</span>
            <strong>${this.formatearEntero(stats.unidadesVendidas)} uds. vendidas</strong>
          </div>
        </article>
      </section>

      <section class="dashboard-grid">
        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Últimas ventas registradas</h2>
              <p class="card-subtitle">Las 6 operaciones más recientes</p>
            </div>
            <button type="button" class="btn btn-secondary btn-sm" data-ir-vista="ventas">
              Ver todas
            </button>
          </div>
          <div class="table-responsive">
            <table class="data-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Producto / Cliente</th>
                  <th>Fecha</th>
                  <th class="col-num">Cant.</th>
                  <th class="col-num">Total</th>
                </tr>
              </thead>
              <tbody>${filasVentas}</tbody>
            </table>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h2 class="card-title">Productos con stock bajo</h2>
              <p class="card-subtitle">5 unidades disponibles o menos</p>
            </div>
            <button type="button" class="btn btn-secondary btn-sm" data-ir-vista="productos">
              Ver catálogo
            </button>
          </div>
          <div class="table-responsive">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Producto / Proveedor</th>
                  <th class="col-num">Precio</th>
                  <th class="col-num">Stock</th>
                </tr>
              </thead>
              <tbody>${filasBajoStock}</tbody>
            </table>
          </div>
        </div>
      </section>
    `;
  }

  /* ========================================================================
     RENDERIZADO: VISTAS CRUD DE TABLAS
     ======================================================================== */

  renderizarVistaEntidad(entidad, registros, filtroActual = '') {
    const cfg = this.configVistas[entidad];

    this.topbarAcciones.innerHTML = `
      <button type="button" class="btn btn-primary" data-accion="nuevo" data-entidad="${entidad}">
        ${this.iconoPlus()} ${cfg.botonNuevo}
      </button>
    `;

    this.contenidoPrincipal.innerHTML = `
      <section class="card">
        <div class="toolbar">
          <div class="search-box">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <circle cx="11" cy="11" r="8"></circle>
              <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
            <input
              type="text"
              id="input-buscador"
              class="search-input"
              placeholder="${this.escaparHTML(cfg.placeholderBuscar)}"
              value="${this.escaparHTML(filtroActual)}"
              autocomplete="off"
              aria-label="Buscar registros"
            >
            <button
              type="button"
              id="btn-limpiar-busqueda"
              class="search-clear"
              aria-label="Limpiar búsqueda"
              ${filtroActual ? '' : 'hidden'}
            >
              ×
            </button>
          </div>
          <div id="contador-resultados" class="toolbar-meta"></div>
        </div>
        <div id="contenedor-tabla-entidad" class="table-responsive"></div>
      </section>
    `;

    this.actualizarTablaEntidad(entidad, registros, filtroActual);
  }

  actualizarTablaEntidad(entidad, registros, filtroActual = '') {
    const contenedor = document.getElementById('contenedor-tabla-entidad');
    const contador = document.getElementById('contador-resultados');
    const btnLimpiar = document.getElementById('btn-limpiar-busqueda');

    if (!contenedor) return;

    if (btnLimpiar) {
      btnLimpiar.hidden = !filtroActual;
    }

    if (contador) {
      const n = registros.length;
      contador.textContent = filtroActual
        ? `${n} ${n === 1 ? 'resultado encontrado' : 'resultados encontrados'}`
        : `${n} ${n === 1 ? 'registro en total' : 'registros en total'}`;
    }

    if (registros.length === 0) {
      const cfg = this.configVistas[entidad];
      contenedor.innerHTML = `
        <div class="empty-state">
          <div class="empty-state-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <circle cx="11" cy="11" r="8"></circle>
              <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
          </div>
          <h3>${filtroActual ? 'Sin coincidencias para tu búsqueda' : 'No hay registros todavía'}</h3>
          <p>${
            filtroActual
              ? `No se encontraron resultados para "${this.escaparHTML(filtroActual)}". Prueba con otro término.`
              : `Añade el primer registro en la tabla ${entidad} para comenzar a trabajar.`
          }</p>
          ${
            filtroActual
              ? ''
              : `<button type="button" class="btn btn-primary" data-accion="nuevo" data-entidad="${entidad}">
                   ${this.iconoPlus()} ${cfg.botonNuevo}
                 </button>`
          }
        </div>
      `;
      return;
    }

    contenedor.innerHTML = this.construirHTMLTabla(entidad, registros);
  }

  construirHTMLTabla(entidad, registros) {
    if (entidad === 'clientes') {
      return `
        <table class="data-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Nombre</th>
              <th>Correo electrónico</th>
              <th>Teléfono</th>
              <th class="col-actions">Acciones</th>
            </tr>
          </thead>
          <tbody>
            ${registros
              .map(
                (r) => `
              <tr>
                <td class="col-id">#${r.id}</td>
                <td class="cell-primary">${this.escaparHTML(r.nombre)}</td>
                <td>${this.escaparHTML(r.correo_electronico)}</td>
                <td>${
                  r.telefono
                    ? this.escaparHTML(r.telefono)
                    : '<span class="text-muted">Sin teléfono</span>'
                }</td>
                <td class="col-actions">${this.botonesAccionFila('clientes', r.id)}</td>
              </tr>
            `
              )
              .join('')}
          </tbody>
        </table>
      `;
    }

    if (entidad === 'proveedores') {
      return `
        <table class="data-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Nombre</th>
              <th>Teléfono</th>
              <th class="col-actions">Acciones</th>
            </tr>
          </thead>
          <tbody>
            ${registros
              .map(
                (r) => `
              <tr>
                <td class="col-id">#${r.id}</td>
                <td class="cell-primary">${this.escaparHTML(r.nombre)}</td>
                <td>${
                  r.telefono
                    ? this.escaparHTML(r.telefono)
                    : '<span class="text-muted">Sin teléfono</span>'
                }</td>
                <td class="col-actions">${this.botonesAccionFila('proveedores', r.id)}</td>
              </tr>
            `
              )
              .join('')}
          </tbody>
        </table>
      `;
    }

    if (entidad === 'productos') {
      return `
        <table class="data-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Nombre</th>
              <th>Proveedor</th>
              <th class="col-num">Precio</th>
              <th class="col-num">Unidades disponibles</th>
              <th class="col-actions">Acciones</th>
            </tr>
          </thead>
          <tbody>
            ${registros
              .map((r) => {
                const stock = Number(r.unidades_disponibles);
                let badgeClase = 'badge-success';
                if (stock === 0) badgeClase = 'badge-danger';
                else if (stock <= 5) badgeClase = 'badge-warning';

                return `
                  <tr>
                    <td class="col-id">#${r.id}</td>
                    <td class="cell-primary">${this.escaparHTML(r.nombre)}</td>
                    <td>
                      <span class="badge badge-neutral">
                        #${r.proveedor_id} · ${this.escaparHTML(r.proveedor_nombre)}
                      </span>
                    </td>
                    <td class="col-num font-semibold">${this.formatearMoneda(r.precio)}</td>
                    <td class="col-num">
                      <span class="badge ${badgeClase}">${this.formatearEntero(stock)} uds.</span>
                    </td>
                    <td class="col-actions">${this.botonesAccionFila('productos', r.id)}</td>
                  </tr>
                `;
              })
              .join('')}
          </tbody>
        </table>
      `;
    }

    if (entidad === 'ventas') {
      return `
        <table class="data-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Fecha de venta</th>
              <th>Cliente</th>
              <th>Producto</th>
              <th class="col-num">Cantidad</th>
              <th class="col-num">Precio unit.</th>
              <th class="col-num">Total</th>
              <th class="col-actions">Acciones</th>
            </tr>
          </thead>
          <tbody>
            ${registros
              .map(
                (r) => `
              <tr>
                <td class="col-id">#${r.id}</td>
                <td>${this.formatearFecha(r.fecha_venta)}</td>
                <td>
                  <span class="cell-primary">${this.escaparHTML(r.cliente_nombre)}</span>
                  <span class="cell-secondary">ID #${r.cliente_id}</span>
                </td>
                <td>
                  <span class="cell-primary">${this.escaparHTML(r.producto_nombre)}</span>
                  <span class="cell-secondary">ID #${r.producto_id}</span>
                </td>
                <td class="col-num">${this.formatearEntero(r.cantidad)}</td>
                <td class="col-num">${this.formatearMoneda(r.precio_unitario)}</td>
                <td class="col-num font-semibold">${this.formatearMoneda(r.total)}</td>
                <td class="col-actions">${this.botonesAccionFila('ventas', r.id)}</td>
              </tr>
            `
              )
              .join('')}
          </tbody>
        </table>
      `;
    }

    return '';
  }

  botonesAccionFila(entidad, id) {
    return `
      <div class="actions-group">
        <button
          type="button"
          class="action-btn action-btn-edit"
          data-accion="editar"
          data-entidad="${entidad}"
          data-id="${id}"
          title="Modificar registro #${id}"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
          </svg>
          Editar
        </button>
        <button
          type="button"
          class="action-btn action-btn-delete"
          data-accion="eliminar"
          data-entidad="${entidad}"
          data-id="${id}"
          title="Eliminar registro #${id}"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <polyline points="3 6 5 6 21 6"></polyline>
            <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>
            <path d="M10 11v6"></path>
            <path d="M14 11v6"></path>
          </svg>
          Eliminar
        </button>
      </div>
    `;
  }

  iconoPlus() {
    return `
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
        <line x1="12" y1="5" x2="12" y2="19"></line>
        <line x1="5" y1="12" x2="19" y2="12"></line>
      </svg>
    `;
  }

  /* ========================================================================
     CONSTRUCCIÓN Y GESTIÓN DE FORMULARIOS EN MODAL
     ======================================================================== */

  construirCamposFormulario(entidad, registro = null, catalogos = {}) {
    const r = registro || {};

    if (entidad === 'clientes') {
      return `
        <div class="form-group full-width">
          <label class="form-label" for="campo-nombre">Nombre completo <span class="required">*</span></label>
          <input type="text" id="campo-nombre" name="nombre" class="form-control" maxlength="150"
                 placeholder="Ej. María García López" value="${this.escaparHTML(r.nombre || '')}" required>
          <div class="field-error" data-error-campo="nombre"></div>
        </div>

        <div class="form-group full-width">
          <label class="form-label" for="campo-correo">Correo electrónico <span class="required">*</span></label>
          <input type="email" id="campo-correo" name="correo_electronico" class="form-control"
                 placeholder="Ej. maria.garcia@correo.es" value="${this.escaparHTML(r.correo_electronico || '')}" required>
          <span class="form-help">Debe ser único en la tabla clientes.</span>
          <div class="field-error" data-error-campo="correo_electronico"></div>
        </div>

        <div class="form-group full-width">
          <label class="form-label" for="campo-telefono">Teléfono</label>
          <input type="tel" id="campo-telefono" name="telefono" class="form-control"
                 placeholder="Opcional · Ej. +34 600 123 456" value="${this.escaparHTML(r.telefono || '')}">
          <div class="field-error" data-error-campo="telefono"></div>
        </div>
      `;
    }

    if (entidad === 'proveedores') {
      return `
        <div class="form-group full-width">
          <label class="form-label" for="campo-nombre">Nombre del proveedor <span class="required">*</span></label>
          <input type="text" id="campo-nombre" name="nombre" class="form-control" maxlength="150"
                 placeholder="Ej. Suministros Tecnológicos S.L." value="${this.escaparHTML(r.nombre || '')}" required>
          <div class="field-error" data-error-campo="nombre"></div>
        </div>

        <div class="form-group full-width">
          <label class="form-label" for="campo-telefono">Teléfono</label>
          <input type="tel" id="campo-telefono" name="telefono" class="form-control"
                 placeholder="Opcional · Ej. +34 910 222 333" value="${this.escaparHTML(r.telefono || '')}">
          <div class="field-error" data-error-campo="telefono"></div>
        </div>
      `;
    }

    if (entidad === 'productos') {
      const proveedores = catalogos.proveedores || [];
      const avisoSinProveedores =
        proveedores.length === 0
          ? `<div class="alert alert-warning full-width" style="margin-bottom: 0;">
               No hay proveedores registrados. Crea primero al menos un proveedor para poder asignar un producto.
             </div>`
          : '';

      const opcionesProveedores = proveedores
        .map(
          (p) =>
            `<option value="${p.id}" ${
              Number(r.proveedor_id) === Number(p.id) ? 'selected' : ''
            }>#${p.id} — ${this.escaparHTML(p.nombre)}</option>`
        )
        .join('');

      return `
        ${avisoSinProveedores}
        <div class="form-group full-width">
          <label class="form-label" for="campo-nombre">Nombre del producto <span class="required">*</span></label>
          <input type="text" id="campo-nombre" name="nombre" class="form-control" maxlength="150"
                 placeholder="Ej. Monitor 27 pulgadas" value="${this.escaparHTML(r.nombre || '')}" required>
          <div class="field-error" data-error-campo="nombre"></div>
        </div>

        <div class="form-group">
          <label class="form-label" for="campo-precio">Precio (€) <span class="required">*</span></label>
          <input type="number" id="campo-precio" name="precio" class="form-control" step="0.01" min="0"
                 placeholder="0.00" value="${r.precio !== undefined ? r.precio : ''}" required>
          <span class="form-help">Valor ≥ 0 (máx. 2 decimales).</span>
          <div class="field-error" data-error-campo="precio"></div>
        </div>

        <div class="form-group">
          <label class="form-label" for="campo-unidades">Unidades disponibles <span class="required">*</span></label>
          <input type="number" id="campo-unidades" name="unidades_disponibles" class="form-control" step="1" min="0"
                 placeholder="0" value="${
                   r.unidades_disponibles !== undefined ? r.unidades_disponibles : ''
                 }" required>
          <span class="form-help">Número entero ≥ 0.</span>
          <div class="field-error" data-error-campo="unidades_disponibles"></div>
        </div>

        <div class="form-group full-width">
          <label class="form-label" for="campo-proveedor">Proveedor <span class="required">*</span></label>
          <select id="campo-proveedor" name="proveedor_id" class="form-control" required>
            <option value="">Selecciona un proveedor...</option>
            ${opcionesProveedores}
          </select>
          <div class="field-error" data-error-campo="proveedor_id"></div>
        </div>
      `;
    }

    if (entidad === 'ventas') {
      const clientes = catalogos.clientes || [];
      const productos = catalogos.productos || [];

      let avisoDependencias = '';
      if (clientes.length === 0 || productos.length === 0) {
        const faltantes = [];
        if (clientes.length === 0) faltantes.push('clientes');
        if (productos.length === 0) faltantes.push('productos');
        avisoDependencias = `
          <div class="alert alert-warning full-width" style="margin-bottom: 0;">
            Necesitas tener al menos un registro en <strong>${faltantes.join(' y ')}</strong> antes de registrar una venta.
          </div>
        `;
      }

      const opcionesClientes = clientes
        .map(
          (c) =>
            `<option value="${c.id}" ${
              Number(r.cliente_id) === Number(c.id) ? 'selected' : ''
            }>#${c.id} — ${this.escaparHTML(c.nombre)}</option>`
        )
        .join('');

      const opcionesProductos = productos
        .map(
          (p) =>
            `<option value="${p.id}" data-precio="${p.precio}" ${
              Number(r.producto_id) === Number(p.id) ? 'selected' : ''
            }>#${p.id} — ${this.escaparHTML(p.nombre)} (${this.formatearMoneda(p.precio)} · Stock: ${
              p.unidades_disponibles
            })</option>`
        )
        .join('');

      const cantidadInicial = r.cantidad !== undefined ? r.cantidad : 1;
      const precioInicial = r.precio_unitario !== undefined ? r.precio_unitario : '';
      const totalInicial =
        precioInicial !== '' ? Number(cantidadInicial) * Number(precioInicial) : 0;

      return `
        ${avisoDependencias}
        <div class="form-group full-width">
          <label class="form-label" for="campo-fecha-venta">Fecha y hora de la venta <span class="required">*</span></label>
          <input type="datetime-local" id="campo-fecha-venta" name="fecha_venta" class="form-control"
                 value="${this.fechaParaInput(r.fecha_venta)}" required>
          <div class="field-error" data-error-campo="fecha_venta"></div>
        </div>

        <div class="form-group full-width">
          <label class="form-label" for="campo-cliente">Cliente <span class="required">*</span></label>
          <select id="campo-cliente" name="cliente_id" class="form-control" required>
            <option value="">Selecciona un cliente...</option>
            ${opcionesClientes}
          </select>
          <div class="field-error" data-error-campo="cliente_id"></div>
        </div>

        <div class="form-group full-width">
          <label class="form-label" for="campo-producto">Producto <span class="required">*</span></label>
          <select id="campo-producto" name="producto_id" class="form-control" required>
            <option value="">Selecciona un producto...</option>
            ${opcionesProductos}
          </select>
          <div class="field-error" data-error-campo="producto_id"></div>
        </div>

        <div class="form-group">
          <label class="form-label" for="campo-cantidad">Cantidad <span class="required">*</span></label>
          <input type="number" id="campo-cantidad" name="cantidad" class="form-control" step="1" min="1"
                 value="${cantidadInicial}" required>
          <span class="form-help">Entero mayor que 0.</span>
          <div class="field-error" data-error-campo="cantidad"></div>
        </div>

        <div class="form-group">
          <label class="form-label" for="campo-precio-unitario">Precio unitario (€) <span class="required">*</span></label>
          <input type="number" id="campo-precio-unitario" name="precio_unitario" class="form-control" step="0.01" min="0"
                 placeholder="0.00" value="${precioInicial}" required>
          <span class="form-help">Se completa al elegir producto.</span>
          <div class="field-error" data-error-campo="precio_unitario"></div>
        </div>

        <div class="summary-box">
          <span class="summary-box-label">Importe total estimado</span>
          <span id="venta-total-estimado" class="summary-box-value">${this.formatearMoneda(
            totalInicial
          )}</span>
        </div>
      `;
    }

    return '';
  }

  abrirModalFormulario({ titulo, textoGuardar = 'Guardar', camposHTML }) {
    this.modalTitulo.textContent = titulo;
    this.btnGuardarModal.textContent = textoGuardar;
    this.formCampos.innerHTML = camposHTML;
    this.limpiarErroresFormulario();
    this.modalFormulario.hidden = false;

    const primerInput = this.formCampos.querySelector('input, select');
    if (primerInput) {
      primerInput.focus();
    }
  }

  cerrarModalFormulario() {
    this.modalFormulario.hidden = true;
    this.formCampos.innerHTML = '';
    this.limpiarErroresFormulario();
  }

  leerDatosFormulario() {
    const datos = {};
    const formData = new FormData(this.formCrud);
    for (const [clave, valor] of formData.entries()) {
      datos[clave] = valor;
    }
    return datos;
  }

  limpiarErroresFormulario() {
    this.formErrorGeneral.hidden = true;
    this.formErrorGeneral.textContent = '';

    this.formCampos.querySelectorAll('.is-invalid').forEach((el) => {
      el.classList.remove('is-invalid');
    });
    this.formCampos.querySelectorAll('.field-error').forEach((el) => {
      el.textContent = '';
    });
  }

  mostrarErroresFormulario(mensajeGeneral, erroresCampos = {}) {
    this.limpiarErroresFormulario();

    if (mensajeGeneral) {
      this.formErrorGeneral.textContent = mensajeGeneral;
      this.formErrorGeneral.hidden = false;
    }

    let primerCampoInvalido = null;
    Object.entries(erroresCampos).forEach(([campo, mensaje]) => {
      const input = this.formCampos.querySelector(`[name="${campo}"]`);
      const contenedorError = this.formCampos.querySelector(`[data-error-campo="${campo}"]`);

      if (input) {
        input.classList.add('is-invalid');
        if (!primerCampoInvalido) primerCampoInvalido = input;
      }
      if (contenedorError) {
        contenedorError.textContent = mensaje;
      }
    });

    if (primerCampoInvalido) {
      primerCampoInvalido.focus();
    }
  }

  actualizarTotalEstimadoVenta() {
    const inputCant = document.getElementById('campo-cantidad');
    const inputPrecio = document.getElementById('campo-precio-unitario');
    const salida = document.getElementById('venta-total-estimado');
    if (!inputCant || !inputPrecio || !salida) return;

    const cant = Number(inputCant.value || 0);
    const precio = Number(String(inputPrecio.value || '0').replace(',', '.'));
    const total = Number.isNaN(cant) || Number.isNaN(precio) || cant < 0 || precio < 0 ? 0 : cant * precio;
    salida.textContent = this.formatearMoneda(total);
  }

  /* ========================================================================
     MODAL DE CONFIRMACIÓN
     ======================================================================== */

  abrirModalConfirmacion({
    titulo = 'Confirmar eliminación',
    mensaje,
    nota = '',
    textoConfirmar = 'Eliminar',
    alConfirmar
  }) {
    this.confirmTitulo.textContent = titulo;
    this.confirmMensaje.textContent = mensaje;

    if (nota) {
      this.confirmNota.textContent = nota;
      this.confirmNota.hidden = false;
    } else {
      this.confirmNota.textContent = '';
      this.confirmNota.hidden = true;
    }

    this.btnAceptarConfirm.textContent = textoConfirmar;
    this.callbackConfirmacion = alConfirmar;
    this.modalConfirmacion.hidden = false;
    this.btnCancelarConfirm.focus();
  }

  cerrarModalConfirmacion() {
    this.modalConfirmacion.hidden = true;
    this.callbackConfirmacion = null;
  }

  /* ========================================================================
     NOTIFICACIONES TOAST
     ======================================================================== */

  mostrarToast(tipo, titulo, mensaje) {
    const iconos = {
      success:
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>',
      error:
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg>',
      warning:
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>',
      info:
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>'
    };

    const toast = document.createElement('div');
    toast.className = `toast toast-${tipo}`;
    toast.setAttribute('role', tipo === 'error' ? 'alert' : 'status');
    toast.innerHTML = `
      <span class="toast-icon" aria-hidden="true">${iconos[tipo] || iconos.info}</span>
      <div class="toast-body">
        <div class="toast-title">${this.escaparHTML(titulo)}</div>
        <div class="toast-message">${this.escaparHTML(mensaje)}</div>
      </div>
      <button type="button" class="toast-close" aria-label="Cerrar notificación">×</button>
    `;

    const eliminarToast = () => {
      if (toast.parentNode) {
        toast.parentNode.removeChild(toast);
      }
    };

    toast.querySelector('.toast-close').addEventListener('click', eliminarToast);
    this.toastContainer.appendChild(toast);

    const duracion = tipo === 'error' ? 6000 : 3800;
    window.setTimeout(eliminarToast, duracion);
  }
}
