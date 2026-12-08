import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatearPesos } from 'app/metas/formato-metas';
import { ReporteClientesMes } from './models/reporte-clientes.models';
import { etiquetaVendedor, formatearFecha } from './agrupar-reporte';

const MARGEN = 14;

/** Comillas tipográficas a rectas y `?` para lo que no exista en Latin-1 (se conserva la raya "—"). */
export function sanear(s: string | null | undefined): string {
  return (s ?? '')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[^\u0020-\u007E\u00A0-\u00FF\u2014]/g, '?');
}

/**
 * PDF de "Mes por cliente": una tabla por vendedor (cliente y sus ventas) y un total del mes.
 * Usa el reporte completo entregado por el servidor, sin el buscador local.
 */
export function generarPdfReporteClientes(r: ReporteClientesMes, filtrosTexto: string): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });

  doc.setFontSize(14);
  doc.text(sanear(`Clientes por vendedor — ${r.mes}`), MARGEN, 16);
  doc.setFontSize(9);
  const filtros = filtrosTexto.trim() ? filtrosTexto : 'Sin filtros';
  doc.text(doc.splitTextToSize(`Filtros: ${sanear(filtros)}`, 210 - 2 * MARGEN), MARGEN, 23);

  let y = 29;
  for (const v of r.vendedores) {
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    if (y > 270) {
      doc.addPage();
      y = 16;
    }
    doc.text(
      `${sanear(etiquetaVendedor(v))}  (${v.cantidadClientes} clientes, ${v.cantidadVentas} ventas, ${formatearPesos(v.total)})`,
      MARGEN, y);
    doc.setFont('helvetica', 'normal');

    const cuerpo: (string | { content: string; styles: object })[][] = [];
    for (const c of v.clientes) {
      cuerpo.push([
        { content: sanear(`${c.razon ?? ''} (${c.rut})`), styles: { fontStyle: 'bold' } },
        { content: `${c.cantidadVentas} ventas`, styles: { fontStyle: 'bold' } },
        { content: formatearPesos(c.total), styles: { fontStyle: 'bold', halign: 'right' } },
      ]);
      for (const venta of c.ventas) {
        cuerpo.push([`    Venta ${venta.id}`, formatearFecha(venta.fecha), { content: formatearPesos(venta.monto), styles: { halign: 'right' } }]);
      }
    }
    autoTable(doc, {
      startY: y + 2,
      head: [['Cliente / venta', 'Fecha / cantidad', 'Monto']],
      body: cuerpo,
      margin: { left: MARGEN, right: MARGEN },
      styles: { fontSize: 8 },
      headStyles: { fillColor: [60, 60, 60] },
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8;
  }

  autoTable(doc, {
    startY: y,
    body: [[
      { content: 'Total del mes', styles: { fontStyle: 'bold' } },
      { content: `${r.cantidadClientes} clientes, ${r.cantidadVentas} ventas`, styles: { fontStyle: 'bold' } },
      { content: formatearPesos(r.total), styles: { fontStyle: 'bold', halign: 'right' } },
    ]],
    margin: { left: MARGEN, right: MARGEN },
    styles: { fontSize: 9 },
  });
  return doc;
}
