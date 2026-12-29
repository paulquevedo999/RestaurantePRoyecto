// Tarifas contempladas en el modelo original de facturación
export const TARIFAS = [0, 12, 13, 14, 15];

// Validar valores numéricos
export const numeroValido = (v) =>
  v == null || String(v).trim() === "" ? NaN : Number(v);

// Redondear valores
export function redondear(valor, decimales = 2) {
  if (!Number.isFinite(valor)) {
    throw new Error("Se encontró un importe no válido.");
  }

  const factor = 10 ** decimales;

  return Math.round((valor + Number.EPSILON) * factor) / factor;
}

// Redondear importes a 2 decimales
export const dinero = (valor) => redondear(valor, 2);

// Redondear precios unitarios a 6 decimales
export const precioUnitario = (valor) => redondear(valor, 6);

// Verificar tarifa de IVA
export function verificarTarifa(tasa) {
  if (!TARIFAS.includes(tasa)) {
    throw new Error(
      "Tarifa de IVA " + tasa +
      "% no contemplada en el modelo Facturar."
    );
  }

  return tasa;
}

// Calcular precio sin IVA
export function calculaprecioSinimpuestos(precio, porcentaje) {
  const p = numeroValido(precio);
  const t = numeroValido(porcentaje);

  if (
    !Number.isFinite(p) ||
    p < 0 ||
    !Number.isFinite(t) ||
    t < 0
  ) {
    throw new Error("Precio o porcentaje de IVA inválido.");
  }

  return p / (1 + t / 100);
}

// Agregar productos al detalle de la factura
export function llenarDetalle(detalles, producto, cantidadV) {
  const cantidad = numeroValido(cantidadV);
  const precio = numeroValido(producto?.precio);

  const tasa = verificarTarifa(
    numeroValido(producto?.tarifa?.porcentaje)
  );

  if (
    producto?.id == null ||
    !Number.isFinite(cantidad) ||
    cantidad <= 0 ||
    !Number.isFinite(precio) ||
    precio < 0
  ) {
    throw new Error("Producto, cantidad o precio inválidos.");
  }

  // Verificar si el producto ya existe
  const existente = detalles.find(
    (d) => d.detalleproducto.id === producto.id
  );

  // Si existe, aumentar la cantidad
  if (existente) {
    return detalles.map((d) =>
      d === existente
        ? {
            ...d,
            cantidad: Number(d.cantidad) + cantidad,
          }
        : d
    );
  }

  // Si no existe, agregar un nuevo registro
  return [
    ...detalles,
    {
      cantidad,

      codimpuesto: producto.tarifa.codPorcentaje,

      impuesto: tasa,

      precio: precioUnitario(
        calculaprecioSinimpuestos(precio, tasa)
      ),

      totalImpuesto: 0,

      detalleproducto: producto,
    },
  ];
}

// Calcular subtotales, impuestos y total de factura
export function calculosdetallefactura(
  detalles = [],
  propina = 0
) {
  // Clonar los registros para no modificar
  // directamente el estado de React
  const facturaDetalle = detalles.map((d) => ({ ...d }));

  const bases = Object.fromEntries(
    TARIFAS.map((t) => [t, 0])
  );

  const grupos = Object.fromEntries(
    TARIFAS.map((t) => [t, []])
  );

  // Agrupar productos por tarifa de IVA
  for (const d of facturaDetalle) {
    const tasa = verificarTarifa(
      numeroValido(d.impuesto)
    );

    const q = numeroValido(d.cantidad);
    const p = numeroValido(d.precio);

    if (
      !Number.isFinite(q) ||
      q <= 0 ||
      !Number.isFinite(p) ||
      p < 0
    ) {
      throw new Error(
        "Hay un detalle con cantidad o precio inválido."
      );
    }

    bases[tasa] += p * q;

    grupos[tasa].push(d);
  }

  const subtotales = {};
  const impuestos = {};

  // Calcular impuestos por cada tarifa
  for (const tasa of TARIFAS) {
    subtotales[tasa] = dinero(bases[tasa]);

    impuestos[tasa] = dinero(
      (bases[tasa] * tasa) / 100
    );

    // Distribución de centavos del IVA por producto
    const asignaciones = grupos[tasa].map((d, indice) => {
      const exacto = d.precio * d.cantidad * tasa;

      const piso = Math.floor(exacto + 1e-9);

      return {
        d,
        indice,
        piso,
        resto: exacto - piso,
      };
    });

    if (!asignaciones.length) continue;

    const restantes =
      Math.round(impuestos[tasa] * 100) -
      asignaciones.reduce((s, a) => s + a.piso, 0);

    if (
      restantes < 0 ||
      restantes > asignaciones.length
    ) {
      throw new Error(
        "No se pudo conciliar el IVA del detalle."
      );
    }

    // Ordenar por los mayores residuos
    asignaciones.sort(
      (a, b) =>
        b.resto - a.resto || a.indice - b.indice
    );

    // Asignar los centavos restantes
    asignaciones.forEach((a, i) => {
      a.d.totalImpuesto =
        (a.piso + (i < restantes ? 1 : 0)) / 100;
    });
  }

  // Total sin impuestos
  const facturasubtotalsinimpuestos = dinero(
    TARIFAS.reduce(
      (s, t) => s + subtotales[t],
      0
    )
  );

  // Total de impuestos
  const facturaimpuestos = dinero(
    TARIFAS.reduce(
      (s, t) => s + impuestos[t],
      0
    )
  );

  // Propina
  const facturapropina = dinero(
    numeroValido(propina)
  );

  // Total final
  const facturatotalfinal = dinero(
    facturasubtotalsinimpuestos +
    facturaimpuestos +
    facturapropina
  );

  return {
    facturaDetalle,

    facturasubtotal0: subtotales[0],

    facturasubtotal12: subtotales[12],

    facturasubtotal13: subtotales[13],

    facturasubtotal14: subtotales[14],

    facturasubtotal15: subtotales[15],

    facturasubtotalsinimpuestos,

    facturaimpuestos,

    facturapropina,

    facturatotalfinal,
  };
}