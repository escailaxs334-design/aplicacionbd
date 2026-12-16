/**
 * Capa Controlador (MVC): coordina eventos de usuario, llamadas al Modelo
 * y actualizaciones de la Vista.
 */
class Controlador {
  /**
   * @param {Modelo} modelo
   * @param {Vista} vista
   */
  constructor(modelo, vista) {
    this.modelo = modelo;
    this.vista = vista;

    this.vistaActual = 'dashboard';
    this.filtros = {
      clientes: '',
      proveedores: '',
      productos: '',
      ventas: ''
    };

    // Estado del modal activo (creación o edición)
    this.modalEstado = {
      entidad: null,
      idEdicion: null
    };
  }

  iniciar() {
    this.registrarEventos();
    this.vista.actualizarEstadoPersistencia(this.modelo.obtenerModoPersistencia());
    this.actualizarContadores();
    this.cambiarVista('dashboard');
    this.vista.ocultarPantallaCarga();
  }

  registrarEventos() {
    // Navegación del menú lateral
    this.vista.navItems.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.cambiarVista(btn.dataset.vista);
        this.vista.cerrarMenuMovil();
      });
    });

    // Menú responsive móvil
    this.vista.btnAbrirMenu.addEventListener('click', () => this.vista.abrirMenuMovil());
    this.vista.btnCerrarMenu.addEventListener('click', () => this.vista.cerrarMenuMovil());
    this.vista.sidebarBackdrop.addEventListener('click', () => this.vista.cerrarMenuMovil());

    // Herramientas BD en menú lateral
    this.vista.btnCargarEjemplo.addEventListener('click', () => this.manejarCargarEjemplo());
    this.vista.btnExportarBd.addEventListener('click', () => this.manejarExportarBd());
    this.vista.btnReiniciarBd.addEventListener('click', () => this.manejarReiniciarBd());

    // Delegación de eventos en cabecera y contenido principal
    document.addEventListener('click', (evento) => {
      const btnAccion = evento.target.closest('[data-accion]');
      if (btnAccion) {
        const { accion, entidad, id } = btnAccion.dataset;
        if (accion === 'nuevo') {
          this.abrirFormularioCrear(entidad);
        } else if (accion === 'editar') {
          this.abrirFormularioEditar(entidad, Number(id));
        } else if (accion === 'eliminar') {
          this.solicitarEliminacion(entidad, Number(id));
        } else if (accion === 'cargar-ejemplo') {
          this.manejarCargarEjemplo();
        }
        return;
      }

      const tarjetaVista = evento.target.closest('[data-ir-vista]');
      if (tarjetaVista) {
        this.cambiarVista(tarjetaVista.dataset.irVista);
      }
    });

    // Búsqueda en tiempo real en tablas
    this.vista.contenidoPrincipal.addEventListener('input', (evento) => {
      if (evento.target.id === 'input-buscador') {
        const valor = evento.target.value;
        this.filtros[this.vistaActual] = valor;
        this.refrescarTablaActual();
      }
    });

    this.vista.contenidoPrincipal.addEventListener('click', (evento) => {
      if (evento.target.id === 'btn-limpiar-busqueda') {
        this.filtros[this.vistaActual] = '';
        const input = document.getElementById('input-buscador');
        if (input) {
          input.value = '';
          input.focus();
        }
        this.refrescarTablaActual();
      }
    });

    // Eventos del modal de formulario
    this.vista.btnCerrarModal.addEventListener('click', () => this.cerrarFormulario());
    this.vista.btnCancelarModal.addEventListener('click', () => this.cerrarFormulario());
    this.vista.modalFormulario.addEventListener('click', (evento) => {
      if (evento.target === this.vista.modalFormulario) {
        this.cerrarFormulario();
      }
    });

    this.vista.formCrud.addEventListener('submit', (evento) => {
      evento.preventDefault();
      this.manejarEnvioFormulario();
    });

    // Eventos dinámicos dentro del formulario (autocompletado de precio y cálculo total en Ventas)
    this.vista.formCampos.addEventListener('change', (evento) => {
      if (this.modalEstado.entidad === 'ventas' && evento.target.id === 'campo-producto') {
        const opcion = evento.target.selectedOptions[0];
        const precioInput = document.getElementById('campo-precio-unitario');
        if (opcion && opcion.dataset.precio !== undefined && precioInput) {
          precioInput.value = Number(opcion.dataset.precio).toFixed(2);
          this.vista.actualizarTotalEstimadoVenta();
        }
      }
    });

    this.vista.formCampos.addEventListener('input', (evento) => {
      // Quitar estilo de error en cuanto el usuario corrige el campo
      if (evento.target.classList.contains('is-invalid')) {
        evento.target.classList.remove('is-invalid');
        const errEl = this.vista.formCampos.querySelector(
          `[data-error-campo="${evento.target.name}"]`
        );
        if (errEl) errEl.textContent = '';
      }

      if (
        this.modalEstado.entidad === 'ventas' &&
        (evento.target.id === 'campo-cantidad' || evento.target.id === 'campo-precio-unitario')
      ) {
        this.vista.actualizarTotalEstimadoVenta();
      }
    });

    // Eventos del modal de confirmación
    this.vista.btnCerrarConfirm.addEventListener('click', () =>
      this.vista.cerrarModalConfirmacion()
    );
    this.vista.btnCancelarConfirm.addEventListener('click', () =>
      this.vista.cerrarModalConfirmacion()
    );
    this.vista.modalConfirmacion.addEventListener('click', (evento) => {
      if (evento.target === this.vista.modalConfirmacion) {
        this.vista.cerrarModalConfirmacion();
      }
    });
    this.vista.btnAceptarConfirm.addEventListener('click', async () => {
      const fn = this.vista.callbackConfirmacion;
      this.vista.cerrarModalConfirmacion();
      if (typeof fn === 'function') {
        await fn();
      }
    });

    // Tecla Escape para cerrar modales o menú móvil
    document.addEventListener('keydown', (evento) => {
      if (evento.key === 'Escape') {
        if (!this.vista.modalConfirmacion.hidden) {
          this.vista.cerrarModalConfirmacion();
        } else if (!this.vista.modalFormulario.hidden) {
          this.cerrarFormulario();
        } else {
          this.vista.cerrarMenuMovil();
        }
      }
    });
  }

  /* ========================================================================
     NAVEGACIÓN Y ACTUALIZACIÓN DE VISTAS
     ======================================================================== */

  cambiarVista(nombreVista) {
    this.vistaActual = nombreVista;
    this.vista.marcarNavActiva(nombreVista);
    this.renderizarVistaActual();
  }

  renderizarVistaActual() {
    this.actualizarContadores();

    if (this.vistaActual === 'dashboard') {
      const stats = this.modelo.obtenerEstadisticas();
      this.vista.renderizarDashboard(stats);
      return;
    }

    const filtro = this.filtros[this.vistaActual] || '';
    const registros = this.obtenerRegistrosEntidad(this.vistaActual, filtro);
    this.vista.renderizarVistaEntidad(this.vistaActual, registros, filtro);
  }

  refrescarTablaActual() {
    if (this.vistaActual === 'dashboard') return;
    const filtro = this.filtros[this.vistaActual] || '';
    const registros = this.obtenerRegistrosEntidad(this.vistaActual, filtro);
    this.vista.actualizarTablaEntidad(this.vistaActual, registros, filtro);
  }

  actualizarContadores() {
    const contadores = this.modelo.obtenerResumenContadores();
    this.vista.actualizarContadoresSidebar(contadores);
  }

  obtenerRegistrosEntidad(entidad, filtro) {
    switch (entidad) {
      case 'clientes':
        return this.modelo.obtenerClientes(filtro);
      case 'proveedores':
        return this.modelo.obtenerProveedores(filtro);
      case 'productos':
        return this.modelo.obtenerProductos(filtro);
      case 'ventas':
        return this.modelo.obtenerVentas(filtro);
      default:
        return [];
    }
  }

  obtenerCatalogosParaFormulario(entidad) {
    if (entidad === 'productos') {
      return {
        proveedores: this.modelo.obtenerProveedores()
      };
    }
    if (entidad === 'ventas') {
      return {
        clientes: this.modelo.obtenerClientes(),
        productos: this.modelo.obtenerProductos()
      };
    }
    return {};
  }

  /* ========================================================================
     OPERACIONES CRUD: CREAR Y EDITAR
     ======================================================================== */

  abrirFormularioCrear(entidad) {
    this.modalEstado = { entidad, idEdicion: null };
    const titulos = {
      clientes: 'Nuevo cliente',
      proveedores: 'Nuevo proveedor',
      productos: 'Nuevo producto',
      ventas: 'Nueva venta'
    };

    const catalogos = this.obtenerCatalogosParaFormulario(entidad);
    const camposHTML = this.vista.construirCamposFormulario(entidad, null, catalogos);

    this.vista.abrirModalFormulario({
      titulo: titulos[entidad] || 'Nuevo registro',
      textoGuardar: 'Crear registro',
      camposHTML
    });
  }

  abrirFormularioEditar(entidad, id) {
    let registro = null;
    switch (entidad) {
      case 'clientes':
        registro = this.modelo.obtenerClientePorId(id);
        break;
      case 'proveedores':
        registro = this.modelo.obtenerProveedorPorId(id);
        break;
      case 'productos':
        registro = this.modelo.obtenerProductoPorId(id);
        break;
      case 'ventas':
        registro = this.modelo.obtenerVentaPorId(id);
        break;
    }

    if (!registro) {
      this.vista.mostrarToast('error', 'Registro no encontrado', 'El registro seleccionado ya no existe.');
      this.renderizarVistaActual();
      return;
    }

    this.modalEstado = { entidad, idEdicion: id };
    const titulos = {
      clientes: `Editar cliente #${id}`,
      proveedores: `Editar proveedor #${id}`,
      productos: `Editar producto #${id}`,
      ventas: `Editar venta #${id}`
    };

    const catalogos = this.obtenerCatalogosParaFormulario(entidad);
    const camposHTML = this.vista.construirCamposFormulario(entidad, registro, catalogos);

    this.vista.abrirModalFormulario({
      titulo: titulos[entidad] || `Editar registro #${id}`,
      textoGuardar: 'Guardar cambios',
      camposHTML
    });
  }

  cerrarFormulario() {
    this.modalEstado = { entidad: null, idEdicion: null };
    this.vista.cerrarModalFormulario();
  }

  async manejarEnvioFormulario() {
    const { entidad, idEdicion } = this.modalEstado;
    if (!entidad) return;

    const datos = this.vista.leerDatosFormulario();
    const esEdicion = idEdicion !== null;

    try {
      if (entidad === 'clientes') {
        if (esEdicion) await this.modelo.actualizarCliente(idEdicion, datos);
        else await this.modelo.crearCliente(datos);
      } else if (entidad === 'proveedores') {
        if (esEdicion) await this.modelo.actualizarProveedor(idEdicion, datos);
        else await this.modelo.crearProveedor(datos);
      } else if (entidad === 'productos') {
        if (esEdicion) await this.modelo.actualizarProducto(idEdicion, datos);
        else await this.modelo.crearProducto(datos);
      } else if (entidad === 'ventas') {
        if (esEdicion) await this.modelo.actualizarVenta(idEdicion, datos);
        else await this.modelo.crearVenta(datos);
      }

      this.cerrarFormulario();
      this.renderizarVistaActual();
      this.vista.actualizarEstadoPersistencia(this.modelo.obtenerModoPersistencia());

      const nombresSingulares = {
        clientes: 'Cliente',
        proveedores: 'Proveedor',
        productos: 'Producto',
        ventas: 'Venta'
      };
      const nombre = nombresSingulares[entidad] || 'Registro';

      this.vista.mostrarToast(
        'success',
        esEdicion ? `${nombre} actualizado` : `${nombre} creado`,
        esEdicion
          ? 'Los cambios se han guardado correctamente en SQLite e IndexedDB.'
          : 'El nuevo registro se ha guardado correctamente en la base de datos.'
      );
    } catch (error) {
      if (error instanceof ErrorValidacion) {
        this.vista.mostrarErroresFormulario(error.message, error.campos);
      } else {
        // Error de SQLite (por ejemplo UNIQUE en correo_electronico o FOREIGN KEY)
        const camposError = {};
        if (error.message.includes('correo electrónico')) {
          camposError.correo_electronico = error.message;
        }
        this.vista.mostrarErroresFormulario(error.message, camposError);
      }
    }
  }

  /* ========================================================================
     OPERACIÓN CRUD: ELIMINAR CON CONFIRMACIÓN
     ======================================================================== */

  solicitarEliminacion(entidad, id) {
    let descripcion = `el registro #${id}`;
    let nota = '';

    if (entidad === 'clientes') {
      const reg = this.modelo.obtenerClientePorId(id);
      if (reg) descripcion = `al cliente "${reg.nombre}" (#${id})`;
      nota =
        'Restricción ON DELETE RESTRICT: no podrá eliminarse si existen ventas asociadas a este cliente.';
    } else if (entidad === 'proveedores') {
      const reg = this.modelo.obtenerProveedorPorId(id);
      if (reg) descripcion = `al proveedor "${reg.nombre}" (#${id})`;
      nota =
        'Restricción ON DELETE RESTRICT: no podrá eliminarse si existen productos asociados a este proveedor.';
    } else if (entidad === 'productos') {
      const reg = this.modelo.obtenerProductoPorId(id);
      if (reg) descripcion = `el producto "${reg.nombre}" (#${id})`;
      nota =
        'Restricción ON DELETE RESTRICT: no podrá eliminarse si figura en alguna venta registrada.';
    } else if (entidad === 'ventas') {
      descripcion = `la venta #${id}`;
      nota = 'Esta acción eliminará el registro de la tabla ventas de forma permanente.';
    }

    this.vista.abrirModalConfirmacion({
      titulo: 'Confirmar eliminación',
      mensaje: `¿Estás seguro de que deseas eliminar ${descripcion}?`,
      nota,
      textoConfirmar: 'Sí, eliminar',
      alConfirmar: async () => {
        try {
          if (entidad === 'clientes') await this.modelo.eliminarCliente(id);
          else if (entidad === 'proveedores') await this.modelo.eliminarProveedor(id);
          else if (entidad === 'productos') await this.modelo.eliminarProducto(id);
          else if (entidad === 'ventas') await this.modelo.eliminarVenta(id);

          this.renderizarVistaActual();
          this.vista.mostrarToast(
            'success',
            'Registro eliminado',
            'El registro se ha eliminado correctamente de la base de datos.'
          );
        } catch (error) {
          this.vista.mostrarToast('error', 'No se pudo eliminar', error.message);
        }
      }
    });
  }

  /* ========================================================================
     HERRAMIENTAS DE BASE DE DATOS
     ======================================================================== */

  async manejarCargarEjemplo() {
    try {
      await this.modelo.cargarDatosEjemplo();
      this.vista.cerrarMenuMovil();
      this.renderizarVistaActual();
      this.vista.mostrarToast(
        'success',
        'Datos de ejemplo cargados',
        'Se han insertado proveedores, clientes, productos y ventas de prueba.'
      );
    } catch (error) {
      this.vista.mostrarToast('warning', 'Aviso', error.message);
    }
  }

  manejarExportarBd() {
    try {
      const blob = this.modelo.exportarComoBlob();
      const url = URL.createObjectURL(blob);
      const enlace = document.createElement('a');
      const fecha = new Date().toISOString().slice(0, 10);
      enlace.href = url;
      enlace.download = `base_datos_${fecha}.sqlite`;
      document.body.appendChild(enlace);
      enlace.click();
      document.body.removeChild(enlace);
      URL.revokeObjectURL(url);

      this.vista.cerrarMenuMovil();
      this.vista.mostrarToast(
        'info',
        'Base de datos exportada',
        `Se ha descargado el archivo base_datos_${fecha}.sqlite.`
      );
    } catch (error) {
      this.vista.mostrarToast('error', 'Error al exportar', error.message);
    }
  }

  manejarReiniciarBd() {
    this.vista.cerrarMenuMovil();
    this.vista.abrirModalConfirmacion({
      titulo: 'Vaciar base de datos',
      mensaje:
        '¿Seguro que deseas eliminar TODOS los registros de clientes, proveedores, productos y ventas?',
      nota: 'Se conservará la estructura de tablas, pero todos los datos guardados en IndexedDB se borrarán de forma irreversible.',
      textoConfirmar: 'Vaciar todo',
      alConfirmar: async () => {
        try {
          await this.modelo.reiniciarBaseDeDatos();
          this.filtros = { clientes: '', proveedores: '', productos: '', ventas: '' };
          this.renderizarVistaActual();
          this.vista.mostrarToast(
            'success',
            'Base de datos vaciada',
            'Todas las tablas han quedado vacías y listas para nuevos datos.'
          );
        } catch (error) {
          this.vista.mostrarToast('error', 'Error al vaciar', error.message);
        }
      }
    });
  }
}
