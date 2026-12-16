/**
 * Error personalizado para validaciones de campos en el Modelo.
 */
class ErrorValidacion extends Error {
  constructor(mensaje, campos = {}) {
    super(mensaje);
    this.name = 'ErrorValidacion';
    this.campos = campos;
  }
}

/**
 * Capa Modelo (MVC): contiene la lógica de negocio, validaciones y consultas CRUD
 * sobre las tablas clientes, proveedores, productos y ventas.
 */
class Modelo {
  /**
   * @param {Database} database
   */
  constructor(database) {
    this.db = database;
  }

  obtenerModoPersistencia() {
    return this.db.modoPersistencia;
  }

  exportarComoBlob() {
    return this.db.exportarComoBlob();
  }

  async reiniciarBaseDeDatos() {
    await this.db.reiniciarBaseDeDatos();
  }

  /* ========================================================================
     ESTADÍSTICAS Y RESUMEN
     ======================================================================== */

  obtenerResumenContadores() {
    const fila = this.db.consultarUno(`
      SELECT
        (SELECT COUNT(*) FROM clientes) AS clientes,
        (SELECT COUNT(*) FROM proveedores) AS proveedores,
        (SELECT COUNT(*) FROM productos) AS productos,
        (SELECT COUNT(*) FROM ventas) AS ventas
    `);

    return {
      clientes: Number(fila.clientes || 0),
      proveedores: Number(fila.proveedores || 0),
      productos: Number(fila.productos || 0),
      ventas: Number(fila.ventas || 0)
    };
  }

  obtenerEstadisticas() {
    const contadores = this.obtenerResumenContadores();

    const inv = this.db.consultarUno(`
      SELECT
        COALESCE(SUM(unidades_disponibles), 0) AS unidades_totales,
        COALESCE(SUM(precio * unidades_disponibles), 0) AS valor_inventario
      FROM productos
    `);

    const resumenVentas = this.db.consultarUno(`
      SELECT
        COALESCE(SUM(cantidad * precio_unitario), 0) AS ingresos_totales,
        COALESCE(SUM(cantidad), 0) AS unidades_vendidas
      FROM ventas
    `);

    const ventasRecientes = this.db.consultar(`
      SELECT
        v.id,
        v.fecha_venta,
        v.cantidad,
        v.precio_unitario,
        ROUND(v.cantidad * v.precio_unitario, 2) AS total,
        c.nombre AS cliente_nombre,
        p.nombre AS producto_nombre
      FROM ventas v
      INNER JOIN clientes c ON v.cliente_id = c.id
      INNER JOIN productos p ON v.producto_id = p.id
      ORDER BY v.fecha_venta DESC, v.id DESC
      LIMIT 6
    `);

    const productosBajoStock = this.db.consultar(`
      SELECT
        p.id,
        p.nombre,
        p.precio,
        p.unidades_disponibles,
        pr.nombre AS proveedor_nombre
      FROM productos p
      INNER JOIN proveedores pr ON p.proveedor_id = pr.id
      WHERE p.unidades_disponibles <= 5
      ORDER BY p.unidades_disponibles ASC, p.nombre ASC
      LIMIT 6
    `);

    return {
      totalClientes: contadores.clientes,
      totalProveedores: contadores.proveedores,
      totalProductos: contadores.productos,
      totalVentas: contadores.ventas,
      unidadesTotales: Number(inv.unidades_totales || 0),
      valorInventario: Number(inv.valor_inventario || 0),
      ingresosTotales: Number(resumenVentas.ingresos_totales || 0),
      unidadesVendidas: Number(resumenVentas.unidades_vendidas || 0),
      ventasRecientes,
      productosBajoStock
    };
  }

  /* ========================================================================
     CRUD: CLIENTES
     ======================================================================== */

  obtenerClientes(filtro = '') {
    const termino = filtro.trim();
    if (!termino) {
      return this.db.consultar(`
        SELECT id, nombre, correo_electronico, telefono
        FROM clientes
        ORDER BY id DESC
      `);
    }

    const patron = `%${termino}%`;
    return this.db.consultar(
      `
      SELECT id, nombre, correo_electronico, telefono
      FROM clientes
      WHERE CAST(id AS TEXT) LIKE ?
         OR LOWER(nombre) LIKE LOWER(?)
         OR LOWER(correo_electronico) LIKE LOWER(?)
         OR LOWER(COALESCE(telefono, '')) LIKE LOWER(?)
      ORDER BY id DESC
      `,
      [patron, patron, patron, patron]
    );
  }

  obtenerClientePorId(id) {
    return this.db.consultarUno(
      'SELECT id, nombre, correo_electronico, telefono FROM clientes WHERE id = ?',
      [Number(id)]
    );
  }

  validarCliente(datos) {
    const errores = {};
    const nombre = String(datos.nombre || '').trim();
    const correo = String(datos.correo_electronico || '').trim().toLowerCase();
    const telefonoRaw = String(datos.telefono || '').trim();
    const telefono = telefonoRaw === '' ? null : telefonoRaw;

    if (!nombre) {
      errores.nombre = 'El nombre del cliente es obligatorio.';
    } else if (nombre.length > 150) {
      errores.nombre = 'El nombre no puede superar los 150 caracteres.';
    }

    if (!correo) {
      errores.correo_electronico = 'El correo electrónico es obligatorio.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) {
      errores.correo_electronico = 'Introduce un correo electrónico válido (ej. usuario@dominio.com).';
    }

    if (telefono && !/^[0-9+\-\s().]{6,25}$/.test(telefono)) {
      errores.telefono = 'El teléfono contiene caracteres no válidos o es demasiado corto.';
    }

    if (Object.keys(errores).length > 0) {
      throw new ErrorValidacion('Revisa los campos marcados en el formulario.', errores);
    }

    return { nombre, correo_electronico: correo, telefono };
  }

  async crearCliente(datos) {
    const limpio = this.validarCliente(datos);
    return this.db.ejecutar(
      `
      INSERT INTO clientes (nombre, correo_electronico, telefono)
      VALUES (?, ?, ?)
      `,
      [limpio.nombre, limpio.correo_electronico, limpio.telefono]
    );
  }

  async actualizarCliente(id, datos) {
    const limpio = this.validarCliente(datos);
    return this.db.ejecutar(
      `
      UPDATE clientes
      SET nombre = ?, correo_electronico = ?, telefono = ?
      WHERE id = ?
      `,
      [limpio.nombre, limpio.correo_electronico, limpio.telefono, Number(id)]
    );
  }

  async eliminarCliente(id) {
    try {
      return await this.db.ejecutar('DELETE FROM clientes WHERE id = ?', [Number(id)]);
    } catch (error) {
      if (error.message.includes('integridad referencial')) {
        throw new Error(
          'No se puede eliminar este cliente porque tiene ventas asociadas (restricción ON DELETE RESTRICT).'
        );
      }
      throw error;
    }
  }

  /* ========================================================================
     CRUD: PROVEEDORES
     ======================================================================== */

  obtenerProveedores(filtro = '') {
    const termino = filtro.trim();
    if (!termino) {
      return this.db.consultar(`
        SELECT id, nombre, telefono
        FROM proveedores
        ORDER BY id DESC
      `);
    }

    const patron = `%${termino}%`;
    return this.db.consultar(
      `
      SELECT id, nombre, telefono
      FROM proveedores
      WHERE CAST(id AS TEXT) LIKE ?
         OR LOWER(nombre) LIKE LOWER(?)
         OR LOWER(COALESCE(telefono, '')) LIKE LOWER(?)
      ORDER BY id DESC
      `,
      [patron, patron, patron]
    );
  }

  obtenerProveedorPorId(id) {
    return this.db.consultarUno(
      'SELECT id, nombre, telefono FROM proveedores WHERE id = ?',
      [Number(id)]
    );
  }

  validarProveedor(datos) {
    const errores = {};
    const nombre = String(datos.nombre || '').trim();
    const telefonoRaw = String(datos.telefono || '').trim();
    const telefono = telefonoRaw === '' ? null : telefonoRaw;

    if (!nombre) {
      errores.nombre = 'El nombre del proveedor es obligatorio.';
    } else if (nombre.length > 150) {
      errores.nombre = 'El nombre no puede superar los 150 caracteres.';
    }

    if (telefono && !/^[0-9+\-\s().]{6,25}$/.test(telefono)) {
      errores.telefono = 'El teléfono contiene caracteres no válidos o es demasiado corto.';
    }

    if (Object.keys(errores).length > 0) {
      throw new ErrorValidacion('Revisa los campos marcados en el formulario.', errores);
    }

    return { nombre, telefono };
  }

  async crearProveedor(datos) {
    const limpio = this.validarProveedor(datos);
    return this.db.ejecutar(
      'INSERT INTO proveedores (nombre, telefono) VALUES (?, ?)',
      [limpio.nombre, limpio.telefono]
    );
  }

  async actualizarProveedor(id, datos) {
    const limpio = this.validarProveedor(datos);
    return this.db.ejecutar(
      'UPDATE proveedores SET nombre = ?, telefono = ? WHERE id = ?',
      [limpio.nombre, limpio.telefono, Number(id)]
    );
  }

  async eliminarProveedor(id) {
    try {
      return await this.db.ejecutar('DELETE FROM proveedores WHERE id = ?', [Number(id)]);
    } catch (error) {
      if (error.message.includes('integridad referencial')) {
        throw new Error(
          'No se puede eliminar este proveedor porque tiene productos asociados (restricción ON DELETE RESTRICT).'
        );
      }
      throw error;
    }
  }

  /* ========================================================================
     CRUD: PRODUCTOS
     ======================================================================== */

  obtenerProductos(filtro = '') {
    const termino = filtro.trim();
    if (!termino) {
      return this.db.consultar(`
        SELECT
          p.id,
          p.nombre,
          p.precio,
          p.unidades_disponibles,
          p.proveedor_id,
          pr.nombre AS proveedor_nombre
        FROM productos p
        INNER JOIN proveedores pr ON p.proveedor_id = pr.id
        ORDER BY p.id DESC
      `);
    }

    const patron = `%${termino}%`;
    return this.db.consultar(
      `
      SELECT
        p.id,
        p.nombre,
        p.precio,
        p.unidades_disponibles,
        p.proveedor_id,
        pr.nombre AS proveedor_nombre
      FROM productos p
      INNER JOIN proveedores pr ON p.proveedor_id = pr.id
      WHERE CAST(p.id AS TEXT) LIKE ?
         OR LOWER(p.nombre) LIKE LOWER(?)
         OR LOWER(pr.nombre) LIKE LOWER(?)
      ORDER BY p.id DESC
      `,
      [patron, patron, patron]
    );
  }

  obtenerProductoPorId(id) {
    return this.db.consultarUno(
      `
      SELECT id, nombre, precio, unidades_disponibles, proveedor_id
      FROM productos
      WHERE id = ?
      `,
      [Number(id)]
    );
  }

  validarProducto(datos) {
    const errores = {};
    const nombre = String(datos.nombre || '').trim();
    const precioNum = Number(String(datos.precio).replace(',', '.'));
    const unidadesStr = String(datos.unidades_disponibles ?? '').trim();
    const unidadesNum = Number(unidadesStr);
    const proveedorId = Number(datos.proveedor_id);

    if (!nombre) {
      errores.nombre = 'El nombre del producto es obligatorio.';
    } else if (nombre.length > 150) {
      errores.nombre = 'El nombre no puede superar los 150 caracteres.';
    }

    if (String(datos.precio ?? '').trim() === '' || Number.isNaN(precioNum)) {
      errores.precio = 'Introduce un precio válido.';
    } else if (precioNum < 0) {
      errores.precio = 'El precio no puede ser negativo (CHECK precio >= 0).';
    } else if (precioNum > 99999999.99) {
      errores.precio = 'El precio supera el límite permitido NUMERIC(10, 2).';
    }

    if (unidadesStr === '' || Number.isNaN(unidadesNum) || !Number.isInteger(unidadesNum)) {
      errores.unidades_disponibles = 'Introduce un número entero válido.';
    } else if (unidadesNum < 0) {
      errores.unidades_disponibles = 'Las unidades disponibles no pueden ser negativas.';
    }

    if (!Number.isInteger(proveedorId) || proveedorId <= 0) {
      errores.proveedor_id = 'Debes seleccionar un proveedor válido.';
    }

    if (Object.keys(errores).length > 0) {
      throw new ErrorValidacion('Revisa los campos marcados en el formulario.', errores);
    }

    return {
      nombre,
      precio: Math.round(precioNum * 100) / 100,
      unidades_disponibles: unidadesNum,
      proveedor_id: proveedorId
    };
  }

  async crearProducto(datos) {
    const limpio = this.validarProducto(datos);
    return this.db.ejecutar(
      `
      INSERT INTO productos (nombre, precio, unidades_disponibles, proveedor_id)
      VALUES (?, ?, ?, ?)
      `,
      [limpio.nombre, limpio.precio, limpio.unidades_disponibles, limpio.proveedor_id]
    );
  }

  async actualizarProducto(id, datos) {
    const limpio = this.validarProducto(datos);
    return this.db.ejecutar(
      `
      UPDATE productos
      SET nombre = ?, precio = ?, unidades_disponibles = ?, proveedor_id = ?
      WHERE id = ?
      `,
      [
        limpio.nombre,
        limpio.precio,
        limpio.unidades_disponibles,
        limpio.proveedor_id,
        Number(id)
      ]
    );
  }

  async eliminarProducto(id) {
    try {
      return await this.db.ejecutar('DELETE FROM productos WHERE id = ?', [Number(id)]);
    } catch (error) {
      if (error.message.includes('integridad referencial')) {
        throw new Error(
          'No se puede eliminar este producto porque figura en ventas registradas (restricción ON DELETE RESTRICT).'
        );
      }
      throw error;
    }
  }

  /* ========================================================================
     CRUD: VENTAS
     ======================================================================== */

  obtenerVentas(filtro = '') {
    const termino = filtro.trim();
    if (!termino) {
      return this.db.consultar(`
        SELECT
          v.id,
          v.fecha_venta,
          v.cliente_id,
          v.producto_id,
          v.cantidad,
          v.precio_unitario,
          ROUND(v.cantidad * v.precio_unitario, 2) AS total,
          c.nombre AS cliente_nombre,
          p.nombre AS producto_nombre
        FROM ventas v
        INNER JOIN clientes c ON v.cliente_id = c.id
        INNER JOIN productos p ON v.producto_id = p.id
        ORDER BY v.fecha_venta DESC, v.id DESC
      `);
    }

    const patron = `%${termino}%`;
    return this.db.consultar(
      `
      SELECT
        v.id,
        v.fecha_venta,
        v.cliente_id,
        v.producto_id,
        v.cantidad,
        v.precio_unitario,
        ROUND(v.cantidad * v.precio_unitario, 2) AS total,
        c.nombre AS cliente_nombre,
        p.nombre AS producto_nombre
      FROM ventas v
      INNER JOIN clientes c ON v.cliente_id = c.id
      INNER JOIN productos p ON v.producto_id = p.id
      WHERE CAST(v.id AS TEXT) LIKE ?
         OR LOWER(v.fecha_venta) LIKE LOWER(?)
         OR LOWER(c.nombre) LIKE LOWER(?)
         OR LOWER(p.nombre) LIKE LOWER(?)
      ORDER BY v.fecha_venta DESC, v.id DESC
      `,
      [patron, patron, patron, patron]
    );
  }

  obtenerVentaPorId(id) {
    return this.db.consultarUno(
      `
      SELECT id, fecha_venta, cliente_id, producto_id, cantidad, precio_unitario
      FROM ventas
      WHERE id = ?
      `,
      [Number(id)]
    );
  }

  normalizarFechaVenta(valor) {
    const raw = String(valor || '').trim();
    if (!raw) return null;

    // Convierte 'YYYY-MM-DDTHH:MM' o 'YYYY-MM-DDTHH:MM:SS' a 'YYYY-MM-DD HH:MM:SS'
    const match = raw.match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})(?::(\d{2}))?$/);
    if (!match) return null;

    const fecha = match[1];
    const horaMin = match[2];
    const seg = match[3] || '00';
    return `${fecha} ${horaMin}:${seg}`;
  }

  validarVenta(datos) {
    const errores = {};
    const fechaNormalizada = this.normalizarFechaVenta(datos.fecha_venta);
    const clienteId = Number(datos.cliente_id);
    const productoId = Number(datos.producto_id);
    const cantidadStr = String(datos.cantidad ?? '').trim();
    const cantidadNum = Number(cantidadStr);
    const precioNum = Number(String(datos.precio_unitario).replace(',', '.'));

    if (!fechaNormalizada) {
      errores.fecha_venta = 'Debes indicar una fecha y hora válidas.';
    }

    if (!Number.isInteger(clienteId) || clienteId <= 0) {
      errores.cliente_id = 'Debes seleccionar un cliente válido.';
    }

    if (!Number.isInteger(productoId) || productoId <= 0) {
      errores.producto_id = 'Debes seleccionar un producto válido.';
    }

    if (cantidadStr === '' || Number.isNaN(cantidadNum) || !Number.isInteger(cantidadNum)) {
      errores.cantidad = 'La cantidad debe ser un número entero válido.';
    } else if (cantidadNum <= 0) {
      errores.cantidad = 'La cantidad debe ser mayor que 0 (CHECK cantidad > 0).';
    }

    if (String(datos.precio_unitario ?? '').trim() === '' || Number.isNaN(precioNum)) {
      errores.precio_unitario = 'Introduce un precio unitario válido.';
    } else if (precioNum < 0) {
      errores.precio_unitario = 'El precio unitario no puede ser negativo (CHECK precio_unitario >= 0).';
    } else if (precioNum > 99999999.99) {
      errores.precio_unitario = 'El precio unitario supera el límite permitido NUMERIC(10, 2).';
    }

    if (Object.keys(errores).length > 0) {
      throw new ErrorValidacion('Revisa los campos marcados en el formulario.', errores);
    }

    return {
      fecha_venta: fechaNormalizada,
      cliente_id: clienteId,
      producto_id: productoId,
      cantidad: cantidadNum,
      precio_unitario: Math.round(precioNum * 100) / 100
    };
  }

  async crearVenta(datos) {
    const limpio = this.validarVenta(datos);
    return this.db.ejecutar(
      `
      INSERT INTO ventas (fecha_venta, cliente_id, producto_id, cantidad, precio_unitario)
      VALUES (?, ?, ?, ?, ?)
      `,
      [
        limpio.fecha_venta,
        limpio.cliente_id,
        limpio.producto_id,
        limpio.cantidad,
        limpio.precio_unitario
      ]
    );
  }

  async actualizarVenta(id, datos) {
    const limpio = this.validarVenta(datos);
    return this.db.ejecutar(
      `
      UPDATE ventas
      SET fecha_venta = ?, cliente_id = ?, producto_id = ?, cantidad = ?, precio_unitario = ?
      WHERE id = ?
      `,
      [
        limpio.fecha_venta,
        limpio.cliente_id,
        limpio.producto_id,
        limpio.cantidad,
        limpio.precio_unitario,
        Number(id)
      ]
    );
  }

  async eliminarVenta(id) {
    return this.db.ejecutar('DELETE FROM ventas WHERE id = ?', [Number(id)]);
  }

  /* ========================================================================
     CARGA DE DATOS DE EJEMPLO (PARA PRUEBAS RÁPIDAS)
     ======================================================================== */

  async cargarDatosEjemplo() {
    const contadores = this.obtenerResumenContadores();
    const hayDatos =
      contadores.clientes > 0 ||
      contadores.proveedores > 0 ||
      contadores.productos > 0 ||
      contadores.ventas > 0;

    if (hayDatos) {
      throw new Error(
        'La base de datos ya contiene registros. Vacía la base de datos si deseas cargar los datos de ejemplo desde cero.'
      );
    }

    await this.db.ejecutarTransaccion((exec) => {
      const prov1 = exec('INSERT INTO proveedores (nombre, telefono) VALUES (?, ?)', [
        'Tecnología Ibérica S.L.',
        '+34 912 345 678'
      ]);
      const prov2 = exec('INSERT INTO proveedores (nombre, telefono) VALUES (?, ?)', [
        'Distribuciones Levante S.A.',
        '+34 963 456 789'
      ]);
      const prov3 = exec('INSERT INTO proveedores (nombre, telefono) VALUES (?, ?)', [
        'Periféricos del Norte',
        '+34 944 210 330'
      ]);

      const cli1 = exec(
        'INSERT INTO clientes (nombre, correo_electronico, telefono) VALUES (?, ?, ?)',
        ['Laura Martínez Gómez', 'laura.martinez@ejemplo.es', '+34 611 223 344']
      );
      const cli2 = exec(
        'INSERT INTO clientes (nombre, correo_electronico, telefono) VALUES (?, ?, ?)',
        ['Carlos Sánchez Ruiz', 'carlos.sanchez@ejemplo.es', '+34 622 334 455']
      );
      const cli3 = exec(
        'INSERT INTO clientes (nombre, correo_electronico, telefono) VALUES (?, ?, ?)',
        ['Elena Navarro Torres', 'elena.navarro@ejemplo.es', '+34 633 445 566']
      );
      const cli4 = exec(
        'INSERT INTO clientes (nombre, correo_electronico, telefono) VALUES (?, ?, ?)',
        ['David López Fernández', 'david.lopez@ejemplo.es', null]
      );

      const prod1 = exec(
        'INSERT INTO productos (nombre, precio, unidades_disponibles, proveedor_id) VALUES (?, ?, ?, ?)',
        ['Portátil Ultrabook 14"', 899.95, 12, prov1]
      );
      const prod2 = exec(
        'INSERT INTO productos (nombre, precio, unidades_disponibles, proveedor_id) VALUES (?, ?, ?, ?)',
        ['Monitor LED 27" QHD', 279.5, 4, prov1]
      );
      const prod3 = exec(
        'INSERT INTO productos (nombre, precio, unidades_disponibles, proveedor_id) VALUES (?, ?, ?, ?)',
        ['Teclado Mecánico RGB', 84.9, 25, prov3]
      );
      const prod4 = exec(
        'INSERT INTO productos (nombre, precio, unidades_disponibles, proveedor_id) VALUES (?, ?, ?, ?)',
        ['Ratón Ergonómico Inalámbrico', 39.99, 3, prov3]
      );
      const prod5 = exec(
        'INSERT INTO productos (nombre, precio, unidades_disponibles, proveedor_id) VALUES (?, ?, ?, ?)',
        ['Disco SSD NVMe 1TB', 74.0, 0, prov2]
      );

      exec(
        'INSERT INTO ventas (fecha_venta, cliente_id, producto_id, cantidad, precio_unitario) VALUES (?, ?, ?, ?, ?)',
        ['2026-12-10 10:15:00', cli1, prod1, 1, 899.95]
      );
      exec(
        'INSERT INTO ventas (fecha_venta, cliente_id, producto_id, cantidad, precio_unitario) VALUES (?, ?, ?, ?, ?)',
        ['2026-12-12 16:40:00', cli2, prod2, 2, 279.5]
      );
      exec(
        'INSERT INTO ventas (fecha_venta, cliente_id, producto_id, cantidad, precio_unitario) VALUES (?, ?, ?, ?, ?)',
        ['2026-12-14 11:20:00', cli3, prod3, 3, 84.9]
      );
      exec(
        'INSERT INTO ventas (fecha_venta, cliente_id, producto_id, cantidad, precio_unitario) VALUES (?, ?, ?, ?, ?)',
        ['2026-12-15 18:05:00', cli4, prod4, 2, 39.99]
      );
      exec(
        'INSERT INTO ventas (fecha_venta, cliente_id, producto_id, cantidad, precio_unitario) VALUES (?, ?, ?, ?, ?)',
        ['2026-12-16 09:30:00', cli1, prod5, 4, 74.0]
      );
    });
  }
}
