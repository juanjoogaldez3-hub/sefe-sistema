// ============================================================
//  ESTÁNDAR DE DESCARGAS EXCEL (una sola pinta para las cinco)
//  Membrete + encabezado verde + montos en Q + filas alternadas
//  + totales resaltados + anchos automáticos. Antes cada Excel
//  salía distinto y "plano"; ahora todas llaman a estos ayudantes.
// ============================================================
const _XLS_VERDE='173916', _XLS_VERDE_BORDE='0F2A0D', _XLS_CEBRA='F4F6EF',
      _XLS_LINEA='E4E8DA', _XLS_TOTAL_BG='E7ECDB', _XLS_MONEY='"Q"#,##0.00';
// Formato CONTABLE (para estados de cuenta): la "Q" pegada a la izquierda, el
// número alineado a la derecha, negativos entre paréntesis y el cero como guión.
const _XLS_CONTABLE='_("Q"* #,##0.00_);_("Q"* (#,##0.00);_("Q"* "-"??_);_(@_)';
window._XLS_CONTABLE=_XLS_CONTABLE;

// Carga la librería de Excel CON estilos (colores, negrita); si falla,
// respaldo a SheetJS normal (exporta bien, pero sin colores). {XLSX, styled}.
async function _cargarXLSX(){
  try{
    const _m=await import('https://cdn.jsdelivr.net/npm/xlsx-js-style@1.2.0/+esm');
    const X=_m.default||_m;
    if(X&&X.utils)return {XLSX:X,styled:true};
  }catch(_e){}
  const X=await import('https://cdn.sheetjs.com/xlsx-latest/package/xlsx.mjs');
  return {XLSX:X,styled:false};
}

// ── Logo (imagen) en TODOS los Excel ────────────────────────
// xlsx-js-style no embebe imágenes. Un .xlsx por dentro es un zip, así
// que se inyecta el logo a mano: media + drawing + rels + content-types.
// Va detrás del interruptor SEFE_CONFIG.funciones.logoEnExcel (Pruebas
// primero). Si algo falla, baja el Excel SIN logo (nunca se rompe).
function _b64ToU8(b64){const bin=atob(b64);const u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return u;}
function _bajarBlob(blob,filename){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=filename;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1500);}
async function _inyectarLogoXlsx(zip){
  const uri=(typeof marcaActiva()!=='undefined'&&marcaActiva().logo)?marcaActiva().logo:((typeof SEFE_LOGO!=='undefined')?SEFE_LOGO:'');
  const b64=(uri.split(',')[1])||''; if(!b64)throw new Error('sin logo');
  const bytes=_b64ToU8(b64);
  // Dimensiones reales del PNG (IHDR) para respetar la proporción.
  const w=((bytes[16]<<24)|(bytes[17]<<16)|(bytes[18]<<8)|bytes[19])>>>0;
  const h=((bytes[20]<<24)|(bytes[21]<<16)|(bytes[22]<<8)|bytes[23])>>>0;
  const EMU=9525, altoPx=48, anchoPx=Math.round(altoPx*(w/(h||1)));
  const cx=anchoPx*EMU, cy=altoPx*EMU;
  zip.file('xl/media/sefe-logo.png', bytes);
  zip.file('xl/drawings/drawing1.xml',
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+
    '<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">'+
    '<xdr:oneCellAnchor><xdr:from><xdr:col>0</xdr:col><xdr:colOff>19050</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>9525</xdr:rowOff></xdr:from>'+
    '<xdr:ext cx="'+cx+'" cy="'+cy+'"/>'+
    '<xdr:pic><xdr:nvPicPr><xdr:cNvPr id="1" name="Logo"/><xdr:cNvPicPr/></xdr:nvPicPr>'+
    '<xdr:blipFill><a:blip xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill>'+
    '<xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="'+cx+'" cy="'+cy+'"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic>'+
    '<xdr:clientData/></xdr:oneCellAnchor></xdr:wsDr>');
  zip.file('xl/drawings/_rels/drawing1.xml.rels',
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/sefe-logo.png"/></Relationships>');
  // Content types
  let ct=await zip.file('[Content_Types].xml').async('string');
  if(!/Extension="png"/.test(ct))ct=ct.replace('</Types>','<Default Extension="png" ContentType="image/png"/></Types>');
  if(!/drawing1\.xml/.test(ct))ct=ct.replace('</Types>','<Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/></Types>');
  zip.file('[Content_Types].xml', ct);
  // Rels de la primera hoja (crear o agregar)
  const relsPath='xl/worksheets/_rels/sheet1.xml.rels', relFile=zip.file(relsPath);
  const relDrawing='<Relationship Id="rIdLogo" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing1.xml"/>';
  if(relFile){let r=await relFile.async('string');zip.file(relsPath, r.replace('</Relationships>', relDrawing+'</Relationships>'));}
  else zip.file(relsPath,'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+relDrawing+'</Relationships>');
  // Hoja: asegurar xmlns:r y agregar <drawing/>
  const wsPath='xl/worksheets/sheet1.xml';let ws=await zip.file(wsPath).async('string');
  if(!/xmlns:r=/.test(ws))ws=ws.replace(/<worksheet\s/,'<worksheet xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" ');
  if(!/<drawing\s/.test(ws))ws=ws.replace('</worksheet>','<drawing r:id="rIdLogo"/></worksheet>');
  zip.file(wsPath, ws);
}
// Reemplaza a XLSX.writeFile en TODOS los export: baja el .xlsx con el logo.
async function descargarXlsx(XLSX, wb, filename){
  const conLogo=(typeof SEFE_CONFIG!=='undefined'&&SEFE_CONFIG.funciones&&SEFE_CONFIG.funciones.logoEnExcel===true);
  if(!conLogo){XLSX.writeFile(wb, filename);return;}
  try{
    const arr=XLSX.write(wb,{type:'array',bookType:'xlsx'});
    const JSZip=(await import('https://cdn.jsdelivr.net/npm/jszip@3.10.1/+esm')).default;
    const zip=await JSZip.loadAsync(arr);
    await _inyectarLogoXlsx(zip);
    const blob=await zip.generateAsync({type:'blob',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
    _bajarBlob(blob, filename);
  }catch(e){console.error('Excel sin logo (falló la inyección):',e);try{XLSX.writeFile(wb, filename);}catch(_e){}}
}
if(typeof window!=='undefined')window.descargarXlsx=descargarXlsx;
window._cargarXLSX=_cargarXLSX;

// Ancho de columna automático: mide el texto más largo de cada columna
// para que nada salga cortado ni pegado.
function _anchosExcel(XLSX,ws,nCols){
  const rng=XLSX.utils.decode_range(ws['!ref']);
  const cols=[];
  for(let c=0;c<nCols;c++){
    let w=9;
    for(let r=rng.s.r;r<=rng.e.r;r++){
      const cell=ws[XLSX.utils.encode_cell({c,r})];
      if(!cell)continue;
      const v=cell.v==null?'':String(cell.v);
      // el dinero ocupa un poco más por la "Q", los decimales y (contable) los paréntesis
      const esMoney=cell.z&&/Q/.test(cell.z);
      const l=esMoney?Math.max(v.length,11)+3:v.length;
      if(l>w)w=l;
    }
    cols.push({wch:Math.min(w+2,60)});
  }
  return cols;
}

// Aplica el formato estándar a una hoja ya armada (membrete arriba + tabla).
//   o = { styled, headerRow, nCols, dataRows, moneyCols:[idx...],
//         totalRow, brandRow, metaRows:[idx...], cebra }
// Índices de fila/columna en base 0. Las moneyCols reciben el formato de
// quetzales y se alinean a la derecha. Sin librería de estilos igual deja
// anchos y formato Q (lo único que respeta SheetJS normal).
function _estiloExcelHoja(XLSX,ws,o){
  const enc=(c,r)=>XLSX.utils.encode_cell({c,r});
  const money=new Set(o.moneyCols||[]);
  const nCols=o.nCols, hr=o.headerRow, nData=o.dataRows||0;
  // Formato de dinero en columnas de dinero (datos + fila de total). Por
  // defecto quetzales simple; los estados de cuenta pasan el formato contable.
  const fmt=o.moneyFmt||_XLS_MONEY;
  const filasQ=[]; for(let i=0;i<nData;i++)filasQ.push(hr+1+i);
  if(o.totalRow!=null)filasQ.push(o.totalRow);
  money.forEach(c=>filasQ.forEach(r=>{const ref=enc(c,r);if(ws[ref]&&typeof ws[ref].v==='number')ws[ref].z=fmt;}));
  // Anchos automáticos.
  ws['!cols']=_anchosExcel(XLSX,ws,nCols);
  // Título grande del reporte: se fusiona sobre todas las columnas (aunque no
  // haya librería de estilos, la fusión ya lo deja centrado a lo ancho).
  if(o.titleRow!=null&&nCols>1){
    ws['!merges']=ws['!merges']||[];
    ws['!merges'].push({s:{c:0,r:o.titleRow},e:{c:nCols-1,r:o.titleRow}});
  }
  if(!o.styled)return;
  const bFino={style:'thin',color:{rgb:_XLS_LINEA}};
  const bordes={top:bFino,bottom:bFino,left:bFino,right:bFino};
  const bV={style:'thin',color:{rgb:_XLS_VERDE_BORDE}};
  // Encabezado de columnas: verde corporativo, letra blanca, centrado vertical.
  for(let c=0;c<nCols;c++){
    const ref=enc(c,hr); if(!ws[ref])ws[ref]={t:'s',v:''};
    ws[ref].s={font:{bold:true,color:{rgb:'FFFFFF'},sz:11},
      fill:{patternType:'solid',fgColor:{rgb:_XLS_VERDE}},
      alignment:{horizontal:money.has(c)?'right':'left',vertical:'center',wrapText:false},
      border:{top:bV,bottom:bV,left:bV,right:bV}};
  }
  // Datos: bordes finos + filas alternadas (cebra).
  for(let i=0;i<nData;i++){
    const r=hr+1+i, zebra=(o.cebra!==false)&&(i%2===1);
    for(let c=0;c<nCols;c++){
      const ref=enc(c,r); if(!ws[ref])continue;
      const s=ws[ref].s||{};
      s.border=bordes;
      if(zebra)s.fill={patternType:'solid',fgColor:{rgb:_XLS_CEBRA}};
      if(money.has(c))s.alignment=Object.assign({},s.alignment,{horizontal:'right'});
      ws[ref].s=s;
    }
  }
  // Membrete: nombre de la empresa (línea chica arriba a la izquierda).
  if(o.brandRow!=null){
    const ref=enc(0,o.brandRow); if(ws[ref])ws[ref].s={font:{bold:true,sz:12,color:{rgb:_XLS_VERDE}}};
  }
  // Título grande del reporte, centrado a lo ancho de la tabla.
  if(o.titleRow!=null){
    const ref=enc(0,o.titleRow);
    if(ws[ref])ws[ref].s={font:{bold:true,sz:18,color:{rgb:_XLS_VERDE}},alignment:{horizontal:'center',vertical:'center'}};
    ws['!rows']=ws['!rows']||[]; ws['!rows'][o.titleRow]={hpt:26};
  }
  // Membrete: etiquetas (Reporte:, Período:, …) en negrita verde.
  (o.metaRows||[]).forEach(r=>{const ref=enc(0,r);if(ws[ref]){const s=ws[ref].s||{};s.font=Object.assign({bold:true,color:{rgb:_XLS_VERDE}},s.font);ws[ref].s=s;}});
  // Fila de totales: negrita, fondo lima suave, línea verde arriba.
  if(o.totalRow!=null){
    const bTop={style:'medium',color:{rgb:_XLS_VERDE}};
    for(let c=0;c<nCols;c++){
      const ref=enc(c,o.totalRow); if(!ws[ref])continue;
      const s=ws[ref].s||{};
      ws[ref].s=Object.assign(s,{font:{bold:true,color:{rgb:_XLS_VERDE}},
        fill:{patternType:'solid',fgColor:{rgb:_XLS_TOTAL_BG}},
        border:{top:bTop,bottom:bFino,left:bFino,right:bFino}});
      if(money.has(c))ws[ref].s.alignment={horizontal:'right'};
    }
  }
}
window._estiloExcelHoja=_estiloExcelHoja;

// ---- Exportación Excel ----
async function exportarExcel(){
  if(!repLastData.length){toast('Sin datos para exportar','Generá un reporte primero',true);return;}
  try{
  const {XLSX,styled:_styled}=await _cargarXLSX();
  const TIPO_NOMBRES={resumen:'Resumen',costos:'Costos vs Ventas',vendedor:'VALOR FACTURACION VENTAS vs COSTOS',producto:'Ventas por Producto',cliprod:'VENTAS POR CLIENTE Y PRODUCTO',prodcli:'CLIENTES POR PRODUCTO',climes:'VENTAS POR CLIENTE Y MES',climescomp:'COMPARATIVA CLIENTE POR MES',comision:'COMISIONES POR PRODUCTO',seguimiento:'SEGUIMIENTO DE CLIENTES',dircli:'LISTADO DE CLIENTES',factem:'FACTURAS EMITIDAS',cardex:'CARDEX DE INVENTARIO',canalvend:'VENTAS POR CANAL (WHATICKET)',cprov:'Compras por Proveedor',cprod:'Compras por Producto',pagosprov:'PAGOS A PROVEEDORES',gastos:'GASTOS Y PÓLIZAS',cxc:'Pendientes por Cliente',estcta:'ESTADO DE CUENTA GENERAL',factabo:'FACTURAS Y ABONOS',banco:'MOVIMIENTOS DE BANCO',recibos:'LISTADO DE RECIBOS',pagos:'LISTADO DE PAGOS',retenciones:'RETENCIONES IVA-ISR',invactual:'INVENTARIO ACTUAL',invcosto:'INVENTARIO VALORIZADO',invmov:'MOVIMIENTO DE INVENTARIO'};
  const _esInv=(repType==='invactual'||repType==='invcosto');
  // Reportes cuyos números son CANTIDADES (unidades), nunca dinero: no llevan formato "Q".
  const _soloCant=(repType==='invmov'||repType==='invactual');
  const meta=[
    [marcaActiva().membrete],
    [TIPO_NOMBRES[repType]||repType],
    [_esInv?'Existencias al:':'Período:',_esInv?(repFiltros.invFecha?fdate(repFiltros.invFecha):'Hoy'):repRangoLabel()],
    ['Generado el:',fdatehora(new Date())],
    ['Generado por:',currentUser],
    []
  ];
  const HR=6; // fila (0-index) del encabezado de columnas (tras el membrete)
  const ws=XLSX.utils.aoa_to_sheet(meta);
  XLSX.utils.sheet_add_json(ws,repLastData,{origin:'A'+(HR+1)});
  const _keys=Object.keys(repLastData[0]);
  // Columnas de dinero (por nombre; excluye %, cantidades, fechas). En los
  // reportes de sólo-cantidades (inventario en unidades) no hay dinero.
  const _incM=/precio|costo|venta|valor|saldo|monto|margen\s*q|\biva\b|neto|entrada|salida|abono|ganancia|compra|d[eé]bito|cr[eé]dito|pendiente|total|corriente|\bdebe\b|haber|vencido/i;
  const _mesM=/^(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)\b/i;
  const _excM=/%|porcentaje|unidad|cantidad|existencia|recibos?|[oó]rdenes|d[ií]as?|facturas\b/i;
  const _cur=['Corriente','30 Días','60 Días','90 Días','+90 Días'];
  const moneyCols=_soloCant?[]:_keys.map((k,i)=>(_cur.indexOf(k)>=0||(!_excM.test(k)&&(_incM.test(k)||_mesM.test(k)||/^Δ/.test(k))))?i:-1).filter(i=>i>=0);
  // Estados de cuenta (con saldo/movimientos): montos en formato contable.
  const _esEstadoCuenta=['estcta','cxc','factabo','banco'].indexOf(repType)>=0;
  // Fila de TOTALES al pie (suma de columnas numéricas), si el reporte no la trae ya.
  let totalRow=null;
  const _yaTot=repLastData.some(r=>_keys.some(k=>typeof r[k]==='string'&&/^\s*(sub)?total/i.test(r[k])));
  const _excT=/%|porcentaje|unitari|precio\s*lista|fecha|d[ií]as?/i;
  const _sumCols=_keys.filter(k=>!_excT.test(k)&&repLastData.some(r=>typeof r[k]==='number'));
  if(!_yaTot&&_sumCols.length){
    totalRow=HR+1+repLastData.length;
    _keys.forEach((kk,ci)=>{
      const val=ci===0?'TOTALES':(_sumCols.indexOf(kk)>=0?repLastData.reduce((s,r)=>s+(typeof r[kk]==='number'?r[kk]:0),0):null);
      if(val===null)return;
      const ref=XLSX.utils.encode_cell({c:ci,r:totalRow});
      ws[ref]={t:typeof val==='number'?'n':'s',v:val};
    });
    ws['!ref']=XLSX.utils.encode_range({s:{c:0,r:0},e:{c:_keys.length-1,r:totalRow}});
  }
  // Formato estándar: membrete, encabezado verde, Q, filas alternadas, totales, anchos.
  _estiloExcelHoja(XLSX,ws,{styled:_styled,headerRow:HR,nCols:_keys.length,dataRows:repLastData.length,moneyCols,totalRow,brandRow:0,titleRow:1,metaRows:[2,3,4],moneyFmt:_esEstadoCuenta?_XLS_CONTABLE:undefined});
  // Estado de cuenta / Facturas y abonos: los nombres de cliente y "TOTALES
  // CLIENTE" (filas cuya 1ª columna NO es un documento) van en negrita.
  // Documentos: FA/RE/RT/NC en "Facturas y abonos"; sólo FA en estado de cuenta.
  if(_styled&&(repType==='estcta'||repType==='factabo')){
    const _esDoc=repType==='factabo'?/^(FA |RE|RT|NC)/:/^FA /;
    repLastData.forEach((row,i)=>{const doc=(row&&row.Documento)||'';if(doc&&!_esDoc.test(doc)){const ref='A'+(HR+2+i);if(ws[ref])ws[ref].s=Object.assign({},ws[ref].s,{font:{bold:true}});}});
  }
  const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,String(TIPO_NOMBRES[repType]||'Reporte').replace(/[\\\/?*\[\]:]/g,' ').slice(0,31));
  const _archivo=`${marcaActiva().prefijoArchivo}_${repType}_${fechaHoyGT()}.xlsx`;
  descargarXlsx(XLSX,wb,_archivo);
  toast('✓ Excel descargado',_archivo);
  }catch(e){console.error('Error exportando Excel:',e);toast('No se pudo generar el Excel',e.message||String(e),true);}
}
window.exportarExcel=exportarExcel;

// ---- Exportación PDF ----
// Plantilla corporativa compartida (membrete, doble filete verde/lima, pie en cada página)
function _pdfTH(extra){return 'padding:8px 10px;background:#173916;color:#fff;font-size:9.5px;font-weight:600;text-transform:uppercase;letter-spacing:.6px;text-align:left;'+(extra||'');}
function _pdfTD(extra){return 'padding:7px 10px;border-bottom:1px solid #E7EBDF;font-size:11.5px;'+(extra||'');}
function _pdfSec(t){return '<div style="font-size:10.5px;font-weight:700;color:#173916;text-transform:uppercase;letter-spacing:.8px;margin:22px 0 8px;display:flex;align-items:center;gap:10px"><span>'+t+'</span><span style="flex:1;height:1px;background:#D6DCC9"></span></div>';}
// Nombre sugerido para el PDF: el navegador usa document.title al imprimir.
let _pdfNombreSugerido='';
function _pdfNombreArchivo(o){
  let base=o.archivo||((o.titulo||'Documento')+(o.subtitulo?(' - '+o.subtitulo):''));
  base=String(base)
    .replace(/<[^>]*>/g,'')              // por si el subtítulo trae HTML
    .replace(/[\\/:*?"<>|]+/g,' ')       // caracteres inválidos en nombres
    .replace(/[·•]+/g,'-')
    .replace(/\s+/g,' ')
    .trim()
    .slice(0,120);
  return base||'Documento';
}
function _pdfShell(o){
  try{ _pdfNombreSugerido=_pdfNombreArchivo(o); }catch(e){ _pdfNombreSugerido=''; }
  const hoy=new Date();
  const fecha=fdate(hoy);
  const hora=hoy.toLocaleTimeString('es-GT',{hour:'2-digit',minute:'2-digit'});
  const usuario=(typeof currentUser!=='undefined'&&currentUser)?currentUser:'';
  const pageSize=o.tamano?o.tamano:('letter '+(o.orientacion||'portrait'));
  const pageMargin=o.margen||'13mm 12mm 18mm';
  const cmp=o.compacto;
  return `
  <style>@page{size:${pageSize};margin:${pageMargin}}</style>
  <div style="font-family:Inter,Arial,sans-serif;color:#1c1f17;-webkit-print-color-adjust:exact;print-color-adjust:exact">
    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:24px">
      <div>
        <img src="${marcaActiva().logo}" alt="${marcaActiva().membrete}" style="width:${cmp?108:150}px;height:auto;display:block">
      </div>
      ${o.sinTitulo?'':`<div style="text-align:right">
        <div style="display:inline-block;background:#173916;color:#fff;padding:${cmp?'5px 14px':'8px 18px'};border-radius:6px;font-weight:700;font-size:${cmp?13:14}px;letter-spacing:.5px">${o.titulo}</div>
        ${o.subtitulo?`<div style="font-size:12.5px;color:#444;margin-top:${cmp?4:8}px;font-weight:600">${o.subtitulo}</div>`:''}
        ${o.sinEmitido?'':`<div style="font-size:11px;color:#666B5C;margin-top:${cmp?3:6}px">Emitido el ${fecha} · ${hora}${usuario?(cmp?' · Por: '+usuario:'<br>Por: '+usuario):''}</div>`}
      </div>`}
    </div>
    <div style="height:3px;background:#173916;margin-top:${cmp?8:14}px"></div>
    <div style="height:2px;background:#A8C038;margin-top:2px;margin-bottom:${cmp?9:16}px"></div>
    ${o.body}
    ${o.sinPie?'':`<div style="position:fixed;left:0;right:0;bottom:0;background:#fff;border-top:1px solid #D6DCC9;padding-top:5px;display:flex;justify-content:space-between;font-size:9px;color:#909584">
      <span>${marcaActiva().membrete}</span>
      <span>${marcaActiva().nombre} · Sistema de Pedidos y Facturación · ${fdate(hoy)}</span>
    </div>`}
  </div>`;
}
async function _abrirPDF(html){
  let old=document.getElementById('rep-print-area');if(old)old.remove();
  const div=document.createElement('div');div.id='rep-print-area';
  div.innerHTML=html;
  document.body.appendChild(div);
  // Esperar a que el logo esté dibujado. Antes se imprimía en la misma
  // línea en que se armaba el HTML, así que el reporte salía sin logo.
  await esperarImagenes(div);
  // El navegador usa document.title como nombre del PDF al "Guardar como PDF".
  const _titOld=document.title;
  if(_pdfNombreSugerido)document.title=_pdfNombreSugerido;
  window.print();
  setTimeout(()=>{const e=document.getElementById('rep-print-area');if(e)e.remove();document.title=_titOld;},1500);
}
function exportarPDF(){
  if(!repLastData.length){toast('Sin datos para exportar','Generá un reporte primero',true);return;}
  const TIPO_NOMBRES={resumen:'Resumen',costos:'Costos vs Ventas',vendedor:'VALOR FACTURACION VENTAS vs COSTOS',producto:'Ventas por Producto',cliprod:'VENTAS POR CLIENTE Y PRODUCTO',prodcli:'CLIENTES POR PRODUCTO',climes:'VENTAS POR CLIENTE Y MES',climescomp:'COMPARATIVA CLIENTE POR MES',comision:'COMISIONES POR PRODUCTO',seguimiento:'SEGUIMIENTO DE CLIENTES',dircli:'LISTADO DE CLIENTES',factem:'FACTURAS EMITIDAS',cardex:'CARDEX DE INVENTARIO',canalvend:'VENTAS POR CANAL (WHATICKET)',cprov:'Compras por Proveedor',cprod:'Compras por Producto',pagosprov:'PAGOS A PROVEEDORES',gastos:'GASTOS Y PÓLIZAS',cxc:'Pendientes por Cliente',estcta:'ESTADO DE CUENTA GENERAL',factabo:'FACTURAS Y ABONOS',banco:'MOVIMIENTOS DE BANCO',recibos:'LISTADO DE RECIBOS',pagos:'LISTADO DE PAGOS',retenciones:'RETENCIONES IVA-ISR',invactual:'INVENTARIO ACTUAL',invcosto:'INVENTARIO VALORIZADO',invmov:'MOVIMIENTO DE INVENTARIO'};
  const cols=repLastData.length?Object.keys(repLastData[0]):[];
  const MESES_NUM=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
  const esNum=(c)=>['ValorAbono','Monto','Debe','Haber','Total','Ventas','Costo','Costos','Ganancia','Comisión','Margen','Margen Q','Ingresos','Total comprado','Cantidad','Precio Unit.','Venta Total','Costo Unit.','Costo Total','Unidades','Neto','IVA','Valor','Saldo','Entra','Sale','Facturas','Total','Existencias','Existencia','Cantidad','Costo unitario','Costo total',
    'Abonado','Vencido','0-30 días','30-90 días','90+ días','Saldo total','Entradas','Salidas','Saldo actual',
    'Total pagado','Recibos','Unidades compradas','Órdenes'].includes(c)||MESES_NUM.some(m=>c.startsWith(m+' '));
  const ths=cols.map(c=>`<th style="${_pdfTH(esNum(c)?'text-align:right':'')}">${c}</th>`).join('');
  const trs=repLastData.map(row=>`<tr>${cols.map(c=>`<td style="${_pdfTD(esNum(c)?'text-align:right;font-variant-numeric:tabular-nums':'')}">${esNum(c)&&typeof row[c]==='number'?row[c].toLocaleString('es-GT',{minimumFractionDigits:2}):row[c]}</td>`).join('')}</tr>`).join('');
  const _esInvCorte=(repType==='invactual'||repType==='invcosto');
  const _invFch=_esInvCorte&&repFiltros.invFecha&&repFiltros.invFecha<fechaHoyGT()?' · al '+fdate(repFiltros.invFecha):'';
  // Los reportes de existencias a una fecha de corte no llevan rango; el resto sí.
  const _rangoLbl=_esInvCorte?'':repRangoLabel();
  const body=`${_pdfSec((TIPO_NOMBRES[repType]||repType)+_invFch+(_rangoLbl?' · '+_rangoLbl:'')+' · '+repLastData.length+' registros')}
    <table style="width:100%;border-collapse:collapse"><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table>`;
  _abrirPDF(_pdfShell({titulo:'REPORTE',subtitulo:(TIPO_NOMBRES[repType]||repType)+_invFch+(_rangoLbl?' · '+_rangoLbl:''),orientacion:cols.length>6?'landscape':'portrait',body}));
}
window.exportarPDF=exportarPDF;

// ── EXPORTAR INVENTARIO (Excel y PDF) ───────────────────────
function _filasInventario(){
  const _prodsE=deEmpresa(productos); // multiempresa: export de la empresa activa
  let lista=_verInactivos?_prodsE:_prodsE.filter(p=>p.activo!==false);
  if(_filtroMarca)lista=lista.filter(p=>(p.marca||'')===_filtroMarca);
  return lista.map(p=>{
    const provs=(p.proveedorIds||[]).map(id=>{const x=proveedores.find(v=>v.id===id);return x?x.nombre:null;}).filter(Boolean);
    let stock=p.stock;
    if(p.tipoEmpaque==='caja_unidad')stock=`${p.stockCajas||0} cajas + ${p.stock} und`;
    return {'Código':p.codigo||'','Producto':p.nombre||'','Marca':p.marca||'','Proveedor(es)':provs.length?provs.join(', '):'Sin asignar','Existencias':stock};
  });
}
async function exportarInventarioExcel(){
  const data=_filasInventario();
  if(!data.length){toast('Sin productos para exportar','El inventario está vacío',true);return;}
  const XLSX=await import('https://cdn.sheetjs.com/xlsx-latest/package/xlsx.mjs');
  const meta=[['Inventario · '+marcaActiva().nombreDoc],['Generado el:',fdatehora(new Date())],['Generado por:',currentUser],['Marca:',_filtroMarca||'Todas las marcas'],['Total productos:',data.length],[]];
  const ws=XLSX.utils.aoa_to_sheet(meta);
  XLSX.utils.sheet_add_json(ws,data,{origin:'A7'});
  ws['!cols']=[{wch:14},{wch:48},{wch:16},{wch:30},{wch:18}];
  const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'Inventario');
  const fn=`SEFE_Inventario_${fechaHoyGT()}.xlsx`;
  descargarXlsx(XLSX,wb,fn);
  toast('✓ Excel descargado',fn);
}
window.exportarInventarioExcel=exportarInventarioExcel;
function exportarInventarioPDF(){
  const data=_filasInventario();
  if(!data.length){toast('Sin productos para exportar','El inventario está vacío',true);return;}
  const cols=['Código','Producto','Marca','Proveedor(es)','Existencias'];
  const ths=cols.map(c=>`<th style="${_pdfTH(c==='Existencias'?'text-align:right':'')}">${c}</th>`).join('');
  const trs=data.map(row=>`<tr>${cols.map(c=>`<td style="${_pdfTD(c==='Existencias'?'text-align:right':'')}">${row[c]}</td>`).join('')}</tr>`).join('');
  const body=`${_pdfSec('Existencias · '+data.length+' productos'+(_filtroMarca?' · Marca: '+_filtroMarca:''))}
    <table style="width:100%;border-collapse:collapse"><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table>`;
  _abrirPDF(_pdfShell({titulo:'INVENTARIO',subtitulo:_filtroMarca?'Reporte de existencias · '+_filtroMarca:'Reporte de existencias',orientacion:'portrait',body}));
}
window.exportarInventarioPDF=exportarInventarioPDF;


let saveFn=null;
function openMod(title,html,fn){$('#m-title').textContent=title;$('#m-body').innerHTML=html;saveFn=fn;const _sv=$('#m-save');_sv.disabled=false;_sv._busy=false;_sv.textContent='Guardar';_sv.style.display='';_sv.style.background='';_sv.style.color='';
  // Guardado con traba anti doble-clic: mientras corre el handler (aunque sea
  // async), el botón queda deshabilitado. Evita duplicados por doble toque.
  _sv.onclick=async()=>{const b=$('#m-save');if(!saveFn||(b&&b._busy))return;if(b){b._busy=true;b.disabled=true;}try{await saveFn();}catch(e){console.error(e);}finally{if(b){b._busy=false;b.disabled=false;}}};
  $('#ov').classList.add('show');}
function closeMod(){$('#ov').classList.remove('show');$('#ov').classList.remove('modal-wide');}
window.closeMod=closeMod;
$('#m-save').onclick=()=>{if(saveFn)saveFn();};
/* cierre por clic afuera desactivado: el modal solo se cierra con × o Cancelar para no perder datos */
// Pin elegido con el buscador de Google en el campo Dirección (se guarda con el
// cliente). Null = no se tocó la dirección con el buscador (no piso lat/lng).
let _cliFormLatLng=null;
async function _wireDirAutocomplete(){
  try{
    if(typeof GOOGLE_MAPS_KEY==='undefined'||!GOOGLE_MAPS_KEY||(typeof _gmapsAuthFail!=='undefined'&&_gmapsAuthFail))return;
    const inp=document.getElementById('c-dir');
    if(!inp||typeof _cargarGoogleMaps!=='function')return;
    const gm=await _cargarGoogleMaps();
    if(!gm.places||!gm.places.Autocomplete||!document.getElementById('c-dir'))return;
    const ac=new gm.places.Autocomplete(inp,{fields:['geometry','formatted_address','name'],componentRestrictions:{country:'gt'}});
    ac.addListener('place_changed',()=>{
      const pl=ac.getPlace();
      if(pl&&pl.geometry&&pl.geometry.location){
        const loc=pl.geometry.location; _cliFormLatLng={lat:loc.lat(),lng:loc.lng()};
        if(pl.formatted_address)inp.value=pl.formatted_address;
        toast('📍 Ubicación tomada','Se guardará el pin del cliente al Guardar');
      }
    });
  }catch(e){console.error('Autocomplete dirección:',e);}
}
function openCli(id){
  if(!id&&!canCrearCliente()){toast('Sin permiso','Solo Admin y Gerencia pueden crear clientes',true);return;}
  const c=id?clientes.find(x=>x.id===id):null;
  _cliFormLatLng=null;
  const cp=c?c.contactoPagos||{}:{},cc=c?c.contactoCompras||{}:{};
  const tc=c?(c.tiempoCredito!=null?c.tiempoCredito:0):0;
  const OPTS=[0,15,30,45,60];
  const esPers=!OPTS.includes(tc);
  openMod(c?'Editar cliente':'Nuevo cliente',`
  <div class="row"><div><label>Nombre comercial</label><input id="c-nom" value="${c?c.nombre:''}"></div></div>
  <div class="row"><div><label>Razón social</label><input id="c-rs" value="${c?(c.razonSocial||''):''}"></div></div>
  <div class="row"><div><label>NIT (o CF)</label>
    <div style="display:flex;gap:6px">
      <input id="c-nit" value="${c?c.nit:'CF'}" style="flex:1" onkeydown="if(event.key==='Enter'){event.preventDefault();buscarRazonSocial();}">
      <button type="button" class="btn btn-ghost btn-sm" id="btn-buscar-nit" onclick="buscarRazonSocial()" title="Buscar razón social en SAT" style="white-space:nowrap">🔍 Buscar</button>
    </div>
  </div><div><label>Correo</label><input id="c-mail" value="${c?(c.email||''):''}"></div></div>
  <div class="row"><div>
    <label>NITs adicionales de facturación <span style="font-weight:400;color:var(--muted-2)">(si el cliente pide factura a otro NIT)</span></label>
    <div id="nits-sec-lista" style="display:flex;flex-direction:column;gap:7px;margin-bottom:8px">${(c&&c.nitsSecundarios||[]).map((n,i)=>`
      <div class="nit-sec-row" style="display:flex;gap:7px;align-items:center">
        <input class="nit-sec-nit" value="${n.nit||''}" placeholder="NIT" style="flex:0 0 130px">
        <input class="nit-sec-nombre" value="${(n.nombre||'').replace(/"/g,'&quot;')}" placeholder="Nombre de referencia" style="flex:1">
        <button type="button" class="btn btn-ghost btn-sm" onclick="buscarRazonSocialSec(this)" title="Buscar razón social en SAT" style="white-space:nowrap;padding:6px 9px">🔍</button>
        <button type="button" class="x" onclick="this.closest('.nit-sec-row').remove()" title="Quitar">×</button>
      </div>`).join('')}</div>
    <button type="button" class="btn btn-ghost btn-sm" onclick="agregarNitSecRow()"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>Agregar NIT</button>
  </div></div>
  <div class="row"><div><label>Dirección</label><input id="c-dir" value="${c?(c.direccion||'Ciudad'):'Ciudad'}"></div></div>
  <div class="row"><div><label>Dirección de entrega <span style="font-weight:400;color:var(--muted-2)">(si es distinta a la de facturación)</span></label><input id="c-dirent" value="${c?(c.direccionEntrega||''):''}" placeholder="Dejar vacío si entrega en la misma dirección"></div></div>
  <div class="row"><div><label>Hora límite de entrega <span style="font-weight:400;color:var(--muted-2)">(opcional — recibe hasta esta hora)</span></label><input id="c-horalim" type="time" value="${c?(c.horaLimiteEntrega||''):''}" style="max-width:160px"></div></div>
  <div class="row"><div><label>Ruta <span style="font-weight:400;color:var(--muted-2)">(elegí una existente o escribí una nueva)</span></label><input id="c-ruta" list="c-rutas-list" value="${c?(c.ruta||''):''}" placeholder="Ej. Ruta 1, Zona 11…"><datalist id="c-rutas-list">${[...new Set(deEmpresa(clientes).map(x=>(x.ruta||'').trim()).filter(Boolean))].sort().map(r=>`<option value="${escHtml(r)}">`).join('')}</datalist></div></div>
  <div class="row"><div><label>Tiempo de crédito</label><select id="c-tc">
      <option value="0" ${tc===0?'selected':''}>Contado</option>
      <option value="15" ${tc===15?'selected':''}>15 días</option>
      <option value="30" ${tc===30?'selected':''}>30 días</option>
      <option value="45" ${tc===45?'selected':''}>45 días</option>
      <option value="60" ${tc===60?'selected':''}>60 días</option>
      <option value="custom" ${esPers?'selected':''}>Personalizado…</option>
    </select></div>
    <div id="c-tc-custom-wrap" style="${esPers?'':'display:none'}"><label>Días personalizados</label><input id="c-tc-custom" type="number" value="${esPers?tc:''}"></div>
  </div>
  <div class="row"><div><label>Vendedor responsable</label><select id="c-vend">
    <option value="">Sin asignar</option>
    ${(()=>{let vs=(typeof vendedoresEmp==='function'?vendedoresEmp():vendedores).filter(v=>v.activo!==false); /* inactivos: no para asignar; el actual se respeta abajo */if(c&&c.vendedorId&&!vs.some(v=>v.id===c.vendedorId)){const vx=vendedores.find(v=>v.id===c.vendedorId);if(vx)vs=vs.concat(vx);}return vs.map(v=>`<option value="${v.id}" ${c&&c.vendedorId===v.id?'selected':''}>${v.nombre}</option>`).join('');})()}
    </select></div>
  </div>
  <div class="row" id="c-subvend-wrap" style="display:none"><div><label>Sub-vendedor por Whaticket <span style="font-weight:400;color:var(--muted-2)">(quién le vende a este cliente por el canal)</span></label><select id="c-subvend">
    <option value="">— Sin especificar —</option>
    ${SUBVENDEDORES_WHATICKET.map(n=>`<option value="${n.replace(/"/g,'&quot;')}" ${c&&c.subVendedorNombre===n?'selected':''}>${n}</option>`).join('')}
    </select></div>
  </div>
  <div class="row"><div><label>Esta es una sede de <span style="font-weight:400;color:var(--muted-2)">(opcional — mismo NIT, distinta ubicación)</span></label><select id="c-sede">
    <option value="">No es sede (cliente independiente)</option>
    ${deEmpresa(clientes).filter(x=>!x.sedesDe&&x.id!==(c?.id)).map(x=>`<option value="${x.id}" ${c&&c.sedesDe===x.id?'selected':''}>${x.nombre} — ${x.nit}</option>`).join('')}
    </select></div>
  </div>
  <div style="font-size:10.5px;font-weight:700;color:var(--muted-2);text-transform:uppercase;letter-spacing:.5px;margin:6px 0 8px">Contacto de pagos</div>
  <div class="row"><div><label>Nombre</label><input id="cp-nom" value="${cp.nombre||''}"></div><div><label>Teléfono</label><input id="cp-tel" value="${cp.telefono||''}"></div></div>
  <div class="row"><div><label>Correo</label><input id="cp-mail" value="${cp.correo||''}"></div></div>
  <div style="font-size:10.5px;font-weight:700;color:var(--muted-2);text-transform:uppercase;letter-spacing:.5px;margin:6px 0 8px">Contacto de compras</div>
  <div class="row"><div><label>Nombre</label><input id="cc-nom" value="${cc.nombre||''}"></div><div><label>Teléfono</label><input id="cc-tel" value="${cc.telefono||''}"></div></div>
  <div class="row"><div><label>Correo</label><input id="cc-mail" value="${cc.correo||''}"></div></div>`,()=>{
    const nom=$('#c-nom').value.trim();if(!nom)return;
    const tcSel=$('#c-tc').value;
    const tiempoCredito=tcSel==='custom'?(Number($('#c-tc-custom').value)||0):Number(tcSel);
    const vendedorId=$('#c-vend').value?Number($('#c-vend').value):null;
    const sedesDe=$('#c-sede').value?Number($('#c-sede').value):null;
    const _vendSel=vendedores.find(v=>v.id===vendedorId);
    const subVendedorNombre=esVendedorCanal(_vendSel?.nombre)?($('#c-subvend')?.value||null):null;
    const datos={nombre:nom,razonSocial:$('#c-rs').value.trim()||nom,nit:normalizarNit($('#c-nit').value)||'CF',email:$('#c-mail').value,direccion:$('#c-dir').value,direccionEntrega:$('#c-dirent').value.trim(),horaLimiteEntrega:($('#c-horalim')?.value||'').trim(),ruta:$('#c-ruta').value.trim(),tiempoCredito,vendedorId,subVendedorNombre,sedesDe,nitsSecundarios:leerNitsSecundarios(),
      contactoPagos:{nombre:$('#cp-nom').value,telefono:$('#cp-tel').value,correo:$('#cp-mail').value},
      contactoCompras:{nombre:$('#cc-nom').value,telefono:$('#cc-tel').value,correo:$('#cc-mail').value}};
    // Si se eligió una dirección del buscador de Google, guardar también el pin.
    if(_cliFormLatLng){datos.lat=Math.round(_cliFormLatLng.lat*1e6)/1e6;datos.lng=Math.round(_cliFormLatLng.lng*1e6)/1e6;}
    const creditoAnterior=c?(c.tiempoCredito||0):null;
    if(c){Object.assign(c,datos);logAudit('Cliente editado',nom+' · NIT '+datos.nit);toast('✓ Cliente actualizado');if(typeof guardarCliente==='function')guardarCliente(c);}
    else{const nuevo={id:cliN++,...datos,fechaAlta:fechaHoyGT(),precios:{},empresa:empresaParaNuevo(),_nuevo:true};clientes.push(nuevo);logAudit('Cliente creado',nom+' · NIT '+datos.nit);toast('✓ Cliente agregado');if(typeof guardarCliente==='function')guardarCliente(nuevo);}
    closeMod();initForm();renderCli();if(cliActual&&$('#v-clientedet').classList.contains('active'))renderCliDet();
    if(c&&creditoAnterior!==tiempoCredito)ofrecerRecalcVencimientos(c,tiempoCredito);});
  setTimeout(()=>{const s=$('#c-tc');if(s)s.onchange=()=>{$('#c-tc-custom-wrap').style.display=s.value==='custom'?'block':'none';};
    const cv=$('#c-vend'),sw=$('#c-subvend-wrap');
    const toggleSub=()=>{if(!sw)return;const vn=vendedores.find(v=>v.id===Number(cv.value));sw.style.display=esVendedorCanal(vn?.nombre)?'':'none';};
    if(cv){cv.onchange=toggleSub;toggleSub();}
    _wireDirAutocomplete();
  },0);
}
window.openCli=openCli;
// Facturas cambiarias del cliente con saldo pendiente (para recalcular vencimientos)
function facturasPendientesCredito(cli){
  return documentos.filter(d=>d.clienteId===cli.id && d.tipoDoc==='cambiaria' && d.estado!=='anulada' && d.creada && arInfo(d).saldo>0.01);
}
// Al cambiar el crédito de un cliente, ofrecer recalcular el vencimiento de sus facturas PENDIENTES
function ofrecerRecalcVencimientos(cli,dias){
  const pend=facturasPendientesCredito(cli);
  if(!pend.length)return;
  // Automático: al cambiar los días de crédito del cliente, recalcula el vencimiento de sus
  // facturas pendientes (desde la fecha de emisión). Solo afecta facturas con saldo; las pagadas no se tocan.
  pend.forEach(f=>{
    f.diasCredito=dias;
    f.vencimiento=dias>0?new Date(new Date(f.creada).getTime()+dias*86400000).toISOString():null;
    if(typeof guardarDocumento==='function')guardarDocumento(f);
  });
  logAudit('Vencimientos recalculados (auto)',cli.nombre+' · '+pend.length+' factura(s) · '+(dias>0?dias+' días':'contado'));
  toast('✓ Vencimientos actualizados',pend.length+' factura(s) de '+cli.nombre+' · '+(dias>0?dias+' días':'contado'));
  if(typeof renderDocs==='function')renderDocs();
  if(typeof renderCobros==='function')renderCobros();
  if(cliActual&&$('#v-clientedet')&&$('#v-clientedet').classList.contains('active'))renderCliDet();
}
window.ofrecerRecalcVencimientos=ofrecerRecalcVencimientos;
// Agregar una fila vacía de NIT secundario en el formulario del cliente
function agregarNitSecRow(){
  const cont=document.getElementById('nits-sec-lista');
  if(!cont)return;
  const div=document.createElement('div');
  div.className='nit-sec-row';
  div.style.cssText='display:flex;gap:7px;align-items:center';
  div.innerHTML=`<input class="nit-sec-nit" value="" placeholder="NIT" style="flex:0 0 130px">
    <input class="nit-sec-nombre" value="" placeholder="Nombre de referencia" style="flex:1">
    <button type="button" class="btn btn-ghost btn-sm" onclick="buscarRazonSocialSec(this)" title="Buscar razón social en SAT" style="white-space:nowrap;padding:6px 9px">🔍</button>
    <button type="button" class="x" onclick="this.closest('.nit-sec-row').remove()" title="Quitar">×</button>`;
  cont.appendChild(div);
}
window.agregarNitSecRow=agregarNitSecRow;
// Leer los NITs secundarios del formulario
function leerNitsSecundarios(){
  const filas=document.querySelectorAll('#nits-sec-lista .nit-sec-row');
  const arr=[];
  filas.forEach(f=>{
    const nit=normalizarNit(f.querySelector('.nit-sec-nit')?.value||'');
    const nombre=(f.querySelector('.nit-sec-nombre')?.value||'').trim();
    if(nit)arr.push({nit,nombre:nombre||nit});
  });
  return arr;
}

// ── CONSULTAR NIT EN SAT (vía backend EcoFactura) ───────────
// Aviso cuando EcoFactura no devuelve el nombre del NIT. El código 1051 es
// "NIT válido pero no registrado en la base de datos" de EcoFactura: el NIT
// existe (dígito correcto) pero su copia del registro de la SAT todavía no lo
// tiene (NIT nuevos). Se puede guardar igual escribiendo la razón social.
function _avisoNitNoEncontrado(data){
  if(data&&String(data.codigo)==='1051')
    toast('NIT válido, pero EcoFactura aún no lo tiene','Pasa con NIT nuevos. Escribí la razón social a mano, tal como sale en la SAT, y guardá el cliente.',true);
  else if(data&&String(data.codigo)==='1050')
    toast('NIT inválido','El dígito verificador no cuadra: revisá el número (el último puede ser K).',true);
  else toast('NIT no encontrado',(data&&data.mensaje)||'La SAT no devolvió datos para ese NIT',true);
}
// Consulta el NIT en el endpoint /api/nit y autocompleta la
// razón social (y el nombre comercial si está vacío).
async function buscarRazonSocial(){
  const nitInput=$('#c-nit');
  if(!nitInput)return;
  const nit=(nitInput.value||'').trim();
  if(!nit||nit.toUpperCase()==='CF'){
    toast('Ingresá un NIT','Escribí el NIT antes de buscar',true);
    return;
  }
  if(typeof FEL_BACKEND_URL==='undefined'||FEL_BACKEND_URL.includes('TU-BACKEND')){
    toast('Backend no configurado','No se puede consultar el NIT sin el backend FEL',true);
    return;
  }
  const btn=$('#btn-buscar-nit');
  const txtOrig=btn?btn.textContent:'';
  if(btn){btn.disabled=true;btn.textContent='Buscando…';}
  try{
    const r=await fetch(FEL_BACKEND_URL.replace(/\/$/,'')+'/api/nit/'+encodeURIComponent(nit));
    const data=await r.json();
    // Error de servidor/conexión
    if(!r.ok&&data.error){
      toast('Error al consultar',data.error,true);
      return;
    }
    // EcoFactura devuelve { valido, nit, nombre, direccion } o { valido:false, codigo, mensaje }
    if(data.valido===false){
      _avisoNitNoEncontrado(data);
      return;
    }
    const razon=data.nombre||'';
    if(razon){
      const rs=$('#c-rs');if(rs)rs.value=razon;
      const nom=$('#c-nom');if(nom&&!nom.value.trim())nom.value=razon;
      if(data.direccion){const dir=$('#c-dir');if(dir&&(!dir.value.trim()||dir.value.trim()==='Ciudad'))dir.value=data.direccion;}
      // Normaliza el NIT al que devolvió la SAT (sin guiones)
      if(data.nit&&nitInput)nitInput.value=data.nit;
      toast('✓ NIT encontrado',razon);
    }else{
      toast('Sin razón social','La SAT no devolvió el nombre para ese NIT',true);
    }
  }catch(e){
    console.error('Error consultando NIT:',e);
    toast('Error de conexión','No se pudo consultar el NIT. Revisá tu conexión.',true);
  }finally{
    if(btn){btn.disabled=false;btn.textContent=txtOrig;}
  }
}
window.buscarRazonSocial=buscarRazonSocial;

// Consulta la razón social en SAT para una fila de NIT secundario y llena su nombre
async function buscarRazonSocialSec(btn){
  const row=btn.closest('.nit-sec-row');if(!row)return;
  const nitInput=row.querySelector('.nit-sec-nit');
  const nombreInput=row.querySelector('.nit-sec-nombre');
  const nit=(nitInput?.value||'').trim();
  if(!nit||nit.toUpperCase()==='CF'){toast('Ingresá un NIT','Escribí el NIT secundario antes de buscar',true);return;}
  if(typeof FEL_BACKEND_URL==='undefined'||FEL_BACKEND_URL.includes('TU-BACKEND')){toast('Backend no configurado','No se puede consultar el NIT sin el backend FEL',true);return;}
  const txtOrig=btn.textContent;btn.disabled=true;btn.textContent='…';
  try{
    const r=await fetch(FEL_BACKEND_URL.replace(/\/$/,'')+'/api/nit/'+encodeURIComponent(nit));
    const data=await r.json();
    if(!r.ok&&data.error){toast('Error al consultar',data.error,true);return;}
    if(data.valido===false){_avisoNitNoEncontrado(data);return;}
    const razon=data.nombre||'';
    if(razon){
      if(nombreInput)nombreInput.value=razon;
      if(data.nit&&nitInput)nitInput.value=data.nit; // normaliza el NIT
      toast('✓ NIT encontrado',razon);
    }else{toast('Sin razón social','La SAT no devolvió el nombre para ese NIT',true);}
  }catch(e){console.error('Error consultando NIT secundario:',e);toast('Error de conexión','No se pudo consultar el NIT.',true);}
  finally{btn.disabled=false;btn.textContent=txtOrig;}
}
window.buscarRazonSocialSec=buscarRazonSocialSec;

// ── COMPLETAR RAZÓN SOCIAL MASIVO (clientes sin razón social) ──
// Recorre los clientes con NIT válido pero sin razón social,
// consulta cada NIT en la SAT (con pausa de 1s para no saturar),
// y guarda el resultado. Muestra progreso y resumen al final.
let _cancelarRS=false;
async function completarRazonSocial(){
  if(!canCrearCliente()){toast('Sin permiso','Solo Admin y Gerencia pueden hacer esto',true);return;}
  if(typeof FEL_BACKEND_URL==='undefined'||FEL_BACKEND_URL.includes('TU-BACKEND')){
    toast('Backend no configurado','No se puede consultar la SAT sin el backend',true);return;
  }
  // Candidatos: NIT distinto de CF y sin razón social (o igual al nombre)
  const pend=deEmpresa(clientes).filter(c=>{ // multiempresa
    const nit=(c.nit||'').toUpperCase().replace(/[-\s.]/g,'');
    if(!nit||nit==='CF')return false;
    const rs=(c.razonSocial||'').trim();
    return !rs || rs===c.nombre;
  });

  if(!pend.length){toast('Nada que completar','Todos los clientes con NIT ya tienen razón social');return;}

  _cancelarRS=false;
  openMod('Completar razón social',
    `<p style="font-size:13px;margin-bottom:10px">Se consultarán <b>${pend.length}</b> clientes en la SAT. Esto puede tardar unos <b>${Math.ceil(pend.length/60)} min</b>.</p>
     <div style="background:var(--surface-2);border-radius:8px;padding:14px">
       <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:6px">
         <span id="rs-estado">Listo para empezar</span>
         <span id="rs-cont" class="num">0 / ${pend.length}</span>
       </div>
       <div style="height:8px;background:var(--line);border-radius:6px;overflow:hidden">
         <div id="rs-bar" style="height:100%;width:0%;background:var(--blue,#446084);transition:width .2s"></div>
       </div>
       <div id="rs-log" style="margin-top:10px;max-height:180px;overflow-y:auto;font-size:11.5px;color:var(--muted)"></div>
     </div>
     <div class="note" style="margin-top:10px"><svg viewBox="0 0 24 24"><path d="M12 16v-4M12 8h.01"/><circle cx="12" cy="12" r="10"/></svg><span>No cierres esta ventana mientras corre. Podés cancelar en cualquier momento.</span></div>`,
    null);
  // Cambiar botones del modal
  const sv=$('#m-save');
  if(sv){sv.style.display='';sv.textContent='Empezar';sv.disabled=false;
    sv.onclick=async()=>{
      sv.disabled=true;sv.textContent='Procesando…';
      await _ejecutarRS(pend);
    };
  }
}
window.completarRazonSocial=completarRazonSocial;

async function _ejecutarRS(pend){
  let ok=0,fail=0,i=0;
  const log=$('#rs-log');
  const addLog=(msg,color)=>{if(log){log.innerHTML=`<div style="color:${color||'var(--muted)'}">${msg}</div>`+log.innerHTML;}};
  for(const c of pend){
    if(_cancelarRS){addLog('⏹ Cancelado por el usuario','var(--warn)');break;}
    i++;
    if($('#rs-cont'))$('#rs-cont').textContent=`${i} / ${pend.length}`;
    if($('#rs-bar'))$('#rs-bar').style.width=Math.round(i/pend.length*100)+'%';
    if($('#rs-estado'))$('#rs-estado').textContent='Consultando '+(c.nombre||c.nit);
    try{
      const r=await fetch(FEL_BACKEND_URL.replace(/\/$/,'')+'/api/nit/'+encodeURIComponent(c.nit));
      const data=await r.json();
      if(data.valido!==false && data.nombre){
        c.razonSocial=data.nombre;
        if(data.nit)c.nit=data.nit;
        if(typeof guardarCliente==='function')await guardarCliente(c);
        ok++;
        addLog(`✓ ${c.nombre} → ${data.nombre}`,'var(--ok,#1a7f37)');
      }else{
        fail++;
        addLog(`✗ ${c.nombre||c.nit} · ${data.mensaje||'sin datos'}`,'var(--muted)');
      }
    }catch(e){
      fail++;
      addLog(`✗ ${c.nombre||c.nit} · error de conexión`,'var(--danger)');
    }
    // Pausa de 1 segundo entre consultas
    await new Promise(res=>setTimeout(res,1000));
  }
  if($('#rs-estado'))$('#rs-estado').textContent='Terminado';
  addLog(`<b>Listo: ${ok} actualizados, ${fail} sin datos</b>`,'var(--ink)');
  renderCli();
  const sv=$('#m-save');
  if(sv){sv.textContent='Cerrar';sv.disabled=false;sv.onclick=()=>cerrarTodo();}
  toast('✓ Proceso terminado',`${ok} razones sociales completadas`);
}



function openCliSede(padreId){
  if(!canCrearCliente()){toast('Sin permiso','Solo Admin y Gerencia pueden crear sedes',true);return;}
  const padre=clientes.find(x=>x.id===padreId);if(!padre)return;
  openMod('Nueva sede de '+padre.nombre,`
  <div class="note n-ok" style="margin-bottom:14px"><svg viewBox="0 0 24 24"><path d="M12 16v-4M12 8h.01"/><circle cx="12" cy="12" r="10"/></svg><span>La sede comparte el NIT y razón social de <b>${padre.nombre}</b>. Solo cambian el nombre comercial, la dirección y los contactos.</span></div>
  <div class="row"><div><label>Nombre de la sede</label><input id="cs-nom" placeholder="Ej. ${padre.nombre} — Zona 10"></div></div>
  <div class="row"><div><label>Dirección de la sede</label><input id="cs-dir" placeholder="Dirección física"></div></div>
  <div class="row"><div><label>Dirección de entrega <span style="font-weight:400;color:var(--muted-2)">(si es distinta)</span></label><input id="cs-dirent" placeholder="Dejar vacío si entrega en la misma dirección"></div></div>
  <div class="row"><div><label>Correo</label><input id="cs-mail" value="${padre.email||''}"></div></div>
  <div style="font-size:11.5px;color:var(--muted);margin-top:4px">NIT: <b>${padre.nit}</b> · Razón social: <b>${padre.razonSocial||padre.nombre}</b> · Crédito: <b>${tcLabel(padre.tiempoCredito||0)}</b> (heredados del cliente principal)</div>`,
  ()=>{
    const nom=$('#cs-nom').value.trim();if(!nom){toast('Ingresá el nombre de la sede',null,true);return;}
    const nuevaSede={id:cliN++,nombre:nom,razonSocial:padre.razonSocial||padre.nombre,nit:padre.nit,email:$('#cs-mail').value,direccion:$('#cs-dir').value||'Ciudad',direccionEntrega:$('#cs-dirent').value.trim(),fechaAlta:fechaHoyGT(),tiempoCredito:padre.tiempoCredito||0,vendedorId:padre.vendedorId,sedesDe:padreId,
      contactoPagos:{...padre.contactoPagos},contactoCompras:{...padre.contactoCompras},precios:{...padre.precios},empresa:padre.empresa||empresaParaNuevo(),_nuevo:true};
    clientes.push(nuevaSede);
    logAudit('Sede creada',nom+' · sede de '+padre.nombre+' · NIT '+padre.nit);
    if(typeof guardarCliente==='function')guardarCliente(nuevaSede);
    closeMod();initForm();renderCli();if($('#v-clientedet').classList.contains('active'))renderCliDet();
    toast('✓ Sede agregada',nom);
  });
}
window.openCliSede=openCliSede;
let prodProvSel=[];
let _prodEditando=null;
function openProd(id){
  if(!canEditInventario()){toast('Sin permiso','Solo Admin, Gerencia y Bodega pueden modificar el inventario',true);return;}
  const p=id?productos.find(x=>x.id===id):null;
  _prodEditando=p;
  prodProvSel=p?[...(p.proveedorIds||[])]:[];
  const tipoEmp=p?(p.tipoEmpaque||'unidad'):'unidad';
  openMod(p?'Editar producto':'Nuevo producto',`
  <div class="row"><div style="flex:2"><label>Nombre interno</label><input id="p-nom" value="${p?p.nombre:''}"></div><div><label>Código</label><input id="p-cod" value="${p?p.codigo:''}"></div></div>
  <div class="row"><div style="flex:1"><label>Código de barras <span style="color:var(--muted);font-weight:400">(para escanear en despacho)</span></label>
    <div style="display:flex;gap:8px"><input id="p-barras" placeholder="Escaneá o escribí el código del empaque" value="${p?(p.codigoBarras||''):''}" style="flex:1">
    <button type="button" class="btn btn-ghost btn-sm" onclick="escanearBarrasProducto()" title="Escanear con la cámara">📷</button></div></div></div>
  <div class="row"><div style="flex:1"><label>Marca</label><input id="p-marca" placeholder="Opcional" value="${p?(p.marca||''):''}"></div><div style="flex:1"><label>Categoría <span style="color:var(--muted);font-weight:400">(umbral de stock)</span></label><input id="p-categoria" list="p-cat-list" placeholder="Ej. Papel, Jabón…" value="${p?(p.categoria||''):''}"><datalist id="p-cat-list">${[...new Set([...categorias.map(c=>c.nombre),...deEmpresa(productos).map(x=>x.categoria)].map(s=>(s||'').trim()).filter(Boolean))].sort().map(n=>`<option value="${n.replace(/"/g,'&quot;')}"></option>`).join('')}</datalist></div></div>
  <div style="font-size:10.5px;font-weight:700;color:var(--muted-2);text-transform:uppercase;letter-spacing:.5px;margin:2px 0 8px">Nomenclatura del proveedor</div>
  <div class="row"><div style="flex:2"><label>Nombre del proveedor</label><input id="p-nom-prov" placeholder="Cómo lo llama el proveedor (opcional)" value="${p?(p.nombreProveedor||''):''}"></div><div><label>SKU del proveedor</label><input id="p-sku-prov" placeholder="Ej. QV-DES-1GL" value="${p?(p.skuProveedor||''):''}"></div></div>
  <div class="row"><div><label id="p-pre-lbl">${(tipoEmp==='caja_unidad'||tipoEmp==='caja')?'Precio de venta CAJA (IVA incl.)':'Precio de venta (IVA incl.)'}</label><input id="p-pre" type="number" step="0.01" value="${p?p.precio:0}" oninput="recalcPrecioUnidad()"></div><div><label>Costo</label><input id="p-cos" type="number" step="0.01" value="${p?(p.costo||0):0}"></div></div>
  <div class="row" id="p-row-preuni" style="display:${tipoEmp==='caja_unidad'?'flex':'none'}"><div><label>Precio de venta UNIDAD (IVA incl.)</label><input id="p-preuni" type="number" step="0.01" value="${p?((p.precioUnidad&&p.precioUnidad>0)?p.precioUnidad:(p.unidadesPorCaja?(Number(p.precio)/Number(p.unidadesPorCaja)).toFixed(2):0)):0}"></div><div style="display:flex;align-items:flex-end"><div style="font-size:11.5px;color:var(--muted);padding-bottom:9px">Se calcula solo (caja ÷ unidades) y podés editarlo. El de arriba es el precio de la caja.</div></div></div>
  <div style="font-size:10.5px;font-weight:700;color:var(--muted-2);text-transform:uppercase;letter-spacing:.5px;margin:2px 0 8px">Empaque y unidad</div>
  <div class="row"><div><label>¿Cómo se maneja este producto?</label>
    <select id="p-tipo" onchange="onTipoEmpaque()">
      <option value="unidad" ${tipoEmp==='unidad'?'selected':''}>Solo unidades</option>
      <option value="caja" ${tipoEmp==='caja'?'selected':''}>Solo cajas</option>
      <option value="caja_unidad" ${tipoEmp==='caja_unidad'?'selected':''}>Caja que se convierte a unidades</option>
    </select></div></div>
  <div class="row" id="p-row-upc" style="display:${tipoEmp==='caja_unidad'?'flex':'none'}"><div><label>¿Cuántas unidades trae una caja?</label><input id="p-upc" type="number" min="1" value="${p?(p.unidadesPorCaja||''):''}" placeholder="Ej. 24" oninput="recalcPrecioUnidad()"></div></div>
  <div class="row"><div><label id="p-uni-lbl">Unidad de venta</label><input id="p-uni" value="${p?p.unidad:'UNI'}"></div>
    <div id="p-row-stk"><label id="p-stk-lbl">Stock (unidades)</label><input id="p-stk" type="number" value="${p?p.stock:0}" ${p?'disabled title=\"El stock cambia con compras y pedidos\"':''}></div></div>
  <div class="row" id="p-row-stkcaj" style="display:${tipoEmp==='caja_unidad'?'flex':'none'}"><div><label>Stock de cajas cerradas</label><input id="p-stkcaj" type="number" value="${p?(p.stockCajas||0):0}" ${p?'disabled title=\"El stock cambia con compras y conversiones\"':''}></div></div>
  <div class="note" id="p-aviso-reaco" style="display:none;margin-bottom:13px"><svg viewBox="0 0 24 24"><path d="M12 16v-4M12 8h.01"/><circle cx="12" cy="12" r="10"/></svg><span></span></div>
  <label>Proveedores que surten este producto</label>
  <div id="p-prov-chips" style="display:flex;flex-wrap:wrap;gap:7px;margin-bottom:9px"></div>
  <div style="display:flex;gap:8px;margin-bottom:13px">
    <input id="p-prov-add" list="p-prov-list" placeholder="Buscar proveedor…" style="flex:1">
    <datalist id="p-prov-list"></datalist>
    <button class="btn btn-ghost btn-sm" onclick="addProvProd()">Agregar</button>
  </div>
  <div class="note n-ok" style="margin-bottom:0"><svg viewBox="0 0 24 24"><path d="M12 16v-4M12 8h.01"/><circle cx="12" cy="12" r="10"/></svg><span>El costo se ingresa manualmente y se usa para calcular el margen en reportes.</span></div>`,()=>{
    const nom=$('#p-nom').value.trim();if(!nom)return;
    const proveedorIds=[...prodProvSel];
    const tipoEmpaque=$('#p-tipo').value;
    const unidadesPorCaja=tipoEmpaque==='caja_unidad'?(Number($('#p-upc').value)||0):null;
    if(tipoEmpaque==='caja_unidad'&&!(unidadesPorCaja>0)){toast('Faltan unidades por caja','Indicá cuántas unidades trae una caja',true);return;}
    // "Nombre del proveedor" es cómo LLAMA el proveedor al producto, no el nombre de la empresa
    // proveedora: si escriben el nombre de un proveedor (ej. "IDEAS EN PAPEL"), se deja vacío.
    {const _np=$('#p-nom-prov');const _v=(_np.value||'').trim().toLowerCase();
     if(_v&&(typeof proveedores!=='undefined'?proveedores:[]).some(pr=>String(pr.nombre||'').trim().toLowerCase()===_v)){
       _np.value='';toast('Nombre del proveedor','Ese campo es el nombre del PRODUCTO como lo llama el proveedor, no el nombre del proveedor. Lo dejé vacío.');}}
    const datos={codigo:$('#p-cod').value,codigoBarras:($('#p-barras')?.value||'').trim(),nombre:nom,marca:$('#p-marca').value.trim(),skuProveedor:$('#p-sku-prov').value.trim(),nombreProveedor:$('#p-nom-prov').value.trim(),precio:Number($('#p-pre').value)||0,precioUnidad:Number($('#p-preuni')?.value)||0,costo:Number($('#p-cos').value)||0,unidad:$('#p-uni').value,proveedorIds,tipoEmpaque,unidadesPorCaja,categoria:($('#p-categoria')?.value||'').trim()};
    if(p){
      const tipoViejo=p.tipoEmpaque||'unidad';
      // Si cambió el tipo de empaque y hay stock, reacomodar (o bloquear)
      if(tipoViejo!==tipoEmpaque){
        const reaco=reacomodarStock(p,tipoViejo,tipoEmpaque,unidadesPorCaja);
        if(reaco.bloqueado){toast('No se puede cambiar el tipo',reaco.motivo,true);return;}
        // aplicar el reacomodo calculado
        Object.assign(p,datos,{stock:reaco.stock,stockCajas:reaco.stockCajas});
        logAudit('Producto editado',nom+' · '+datos.codigo+' · Tipo: '+tipoViejo+'→'+tipoEmpaque+' · '+reaco.resumen);
      }else{
        Object.assign(p,datos);
        logAudit('Producto editado',nom+' · '+datos.codigo);
      }
      toast('✓ Producto actualizado');if(typeof guardarProducto==='function')guardarProducto(p);
    }
    else{const nuevo={id:prodN++,...datos,stock:Number($('#p-stk').value)||0,stockCajas:Number($('#p-stkcaj').value)||0,activo:true,empresa:empresaParaNuevo(),_nuevo:true};productos.push(nuevo);logAudit('Producto creado',nom+' · '+datos.codigo);toast('✓ Producto agregado');if(typeof guardarProducto==='function')guardarProducto(nuevo);}
    closeMod();initForm();renderProd();});
  setTimeout(renderProvChips,0);}
window.openProd=openProd;

// Calcula cómo queda el stock al cambiar de tipo de empaque (o bloquea si no encaja)
function reacomodarStock(p,viejo,nuevo,upcNuevo){
  const stock=p.stock||0, cajas=p.stockCajas||0;
  // Unidad ↔ Caja: el número es el mismo, solo cambia el significado de la etiqueta
  if((viejo==='unidad'&&nuevo==='caja')||(viejo==='caja'&&nuevo==='unidad')){
    return {stock:stock, stockCajas:0, resumen:'stock se mantiene en '+stock};
  }
  // Caja → Caja que se convierte: lo que estaba en stock eran cajas → pasa a cajas cerradas
  if(viejo==='caja'&&nuevo==='caja_unidad'){
    return {stock:0, stockCajas:stock, resumen:stock+' cajas pasaron a cajas cerradas, 0 unidades sueltas'};
  }
  // Unidad → Caja que se convierte: lo que estaba en stock eran unidades → quedan como sueltas
  if(viejo==='unidad'&&nuevo==='caja_unidad'){
    return {stock:stock, stockCajas:0, resumen:stock+' unidades quedaron como sueltas, 0 cajas'};
  }
  // Caja que se convierte → Caja: las unidades sueltas no caben en el modelo de solo cajas
  if(viejo==='caja_unidad'&&nuevo==='caja'){
    if(stock>0)return {bloqueado:true, motivo:'Hay '+stock+' unidades sueltas que no caben en "solo cajas". Convertí o vaciá las unidades primero.'};
    return {stock:cajas, stockCajas:0, resumen:cajas+' cajas pasaron a stock'};
  }
  // Caja que se convierte → Unidad: las cajas cerradas habría que convertirlas primero
  if(viejo==='caja_unidad'&&nuevo==='unidad'){
    if(cajas>0)return {bloqueado:true, motivo:'Hay '+cajas+' cajas cerradas. Convertilas a unidades antes de cambiar el tipo.'};
    return {stock:stock, stockCajas:0, resumen:stock+' unidades se mantienen'};
  }
  // Por defecto, sin cambios
  return {stock:stock, stockCajas:cajas, resumen:'sin cambios de stock'};
}

// Recalcula el precio de la UNIDAD suelta = precio de caja ÷ unidades por caja (editable)
function recalcPrecioUnidad(){
  const inp=$('#p-preuni');if(!inp)return;
  if($('#p-tipo')?.value!=='caja_unidad')return;
  const pre=Number($('#p-pre')?.value)||0, upc=Number($('#p-upc')?.value)||0;
  if(upc>0)inp.value=(pre/upc).toFixed(2);
}
window.recalcPrecioUnidad=recalcPrecioUnidad;
function onTipoEmpaque(){
  const t=$('#p-tipo').value;
  const esCajaUnidad=t==='caja_unidad';
  $('#p-row-upc').style.display=esCajaUnidad?'flex':'none';
  $('#p-row-stkcaj').style.display=esCajaUnidad?'flex':'none';
  const _rpu=$('#p-row-preuni');if(_rpu)_rpu.style.display=esCajaUnidad?'flex':'none';
  const _pl=$('#p-pre-lbl');if(_pl)_pl.textContent=(t==='caja_unidad'||t==='caja')?'Precio de venta CAJA (IVA incl.)':'Precio de venta (IVA incl.)';
  if(esCajaUnidad)recalcPrecioUnidad();
  // Ajustar etiquetas
  $('#p-stk-lbl').textContent=esCajaUnidad?'Stock (unidades sueltas)':(t==='caja'?'Stock (cajas)':'Stock (unidades)');
  $('#p-uni-lbl').textContent=t==='caja'?'Unidad (caja)':'Unidad de venta';
  // Unidad predeterminada: UNI para unidades, CAJ para cualquier tipo de caja
  const uniInp=$('#p-uni');
  if(uniInp){
    const actual=(uniInp.value||'').trim().toUpperCase();
    // Solo autocompletar si está vacío o tiene un valor por defecto (UNI/CAJ), para no pisar uno personalizado
    if(actual===''||actual==='UNI'||actual==='CAJ'){
      uniInp.value=(t==='unidad')?'UNI':'CAJ';
    }
  }
  // Aviso de reacomodo si es un producto existente con stock y cambió el tipo
  const aviso=$('#p-aviso-reaco');
  if(aviso&&_prodEditando){
    const viejo=_prodEditando.tipoEmpaque||'unidad';
    if(viejo!==t){
      const upc=Number($('#p-upc')?.value)||_prodEditando.unidadesPorCaja||0;
      const r=reacomodarStock(_prodEditando,viejo,t,upc);
      if(r.bloqueado){
        aviso.style.display='flex';aviso.className='note n-danger';
        aviso.querySelector('span').innerHTML='<b>No se podrá guardar:</b> '+r.motivo;
      }else if((_prodEditando.stock||0)>0||(_prodEditando.stockCajas||0)>0){
        aviso.style.display='flex';aviso.className='note';aviso.style.background='var(--warn-bg)';aviso.style.color='#7A4A07';aviso.style.borderColor='rgba(168,130,0,.2)';
        aviso.querySelector('span').innerHTML='<b>El stock se reacomodará:</b> '+r.resumen;
      }else{aviso.style.display='none';}
    }else{aviso.style.display='none';}
  }
}
window.onTipoEmpaque=onTipoEmpaque;
function renderProvChips(){
  const wrap=$('#p-prov-chips');if(!wrap)return;
  wrap.innerHTML=prodProvSel.length?prodProvSel.map(id=>{const pv=proveedores.find(x=>x.id===id);if(!pv)return'';
    return `<span style="display:inline-flex;align-items:center;gap:6px;background:var(--surface-2);border:1.5px solid var(--line-strong);border-radius:20px;padding:5px 6px 5px 12px;font-size:12.5px;font-weight:600">${pv.nombre}<button class="x" style="width:20px;height:20px" onclick="quitarProvProd(${id})">×</button></span>`;}).join(''):'<span style="font-size:12.5px;color:var(--muted)">Ningún proveedor asignado todavía</span>';
  const list=$('#p-prov-list');if(list)list.innerHTML=deEmpresa(proveedores).filter(pv=>!prodProvSel.includes(pv.id)).map(pv=>`<option value="${pv.nombre}">`).join('');
}
function addProvProd(){
  const inp=$('#p-prov-add');const v=(inp.value||'').trim();if(!v)return;
  const pv=deEmpresa(proveedores).find(x=>(x.nombre||'').toLowerCase()===v.toLowerCase()); // multiempresa
  if(!pv){toast('✗ Proveedor no encontrado','Seleccioná uno de la lista',true);return;}
  if(prodProvSel.includes(pv.id)){toast('Ese proveedor ya está asignado');inp.value='';return;}
  prodProvSel.push(pv.id);inp.value='';renderProvChips();
}
window.addProvProd=addProvProd;
function quitarProvProd(id){prodProvSel=prodProvSel.filter(x=>x!==id);renderProvChips();}
window.quitarProvProd=quitarProvProd;

// ================= AUDITORÍA GLOBAL =================
// ================= DESPACHOS Y ENTREGAS =================
const ESTADO_ENTREGA={
  sin:['Sin asignar','b-muted'],
  asignado:['Asignado','b-info'],
  preparado:['Preparado','b-prep'],
  ruta:['En ruta','b-warn'],
  entregado:['Entregado','b-ok'],
};
// Documentos despachables: SOLO los que se marcaron "para despacho" (entrega a domicilio),
// y que no estén anulados. Todo lo demás (mostrador, historial viejo) queda afuera.
function docsDespachables(){
  return documentos.filter(d=>
    d.paraDespacho===true &&
    d.estado!=='anulada' &&
    ['cambiaria','envio','prestamo'].includes(d.tipoDoc)
  );
}
function estadoEntrega(d){return d.estadoEntrega||'sin';}
// Nombre del repartidor de un documento (usuario ligado a ese piloto, o la
// ficha de piloto vieja).
function _nombreRepartidor(pid){
  if(pid==null)return '';
  const u=(typeof usuarios!=='undefined'?usuarios:[]).find(x=>String(x.pilotoId)===String(pid));
  if(u)return u.nombre;
  const p=(typeof pilotos!=='undefined'?pilotos:[]).find(x=>String(x.id)===String(pid));
  return p?p.nombre:'';
}
// Etiqueta corta del estado de entrega para mostrar FUERA de Despachos
// (Documentos, Cobros, ficha del cliente). Vacía si no va a despacho.
// Entregado → se puede tocar para ver el comprobante (firma/foto).
function badgeEntregaHTML(d){
  if(!d||d.paraDespacho!==true||d.estado==='anulada')return '';
  const est=estadoEntrega(d);
  const st='font-size:10px;margin-top:4px;display:inline-block;white-space:nowrap';
  const quien=_nombreRepartidor(d.pilotoId);
  if(est==='entregado'){
    const ei=d.entregaInfo||{};
    const cuando=ei.fecha?fdatehora(ei.fecha):'';
    return `<div><span class="badge b-ok" style="${st};cursor:pointer" title="Ver comprobante de entrega" onclick="event.stopPropagation();verComprobanteEntrega(${d.id})">✓ Entregado${cuando?' '+cuando:''}${ei.recibe?' · '+escHtml(ei.recibe):''}</span></div>`;
  }
  const txt={sin:'🚚 Por asignar',asignado:'🚚 Asignado',preparado:'📦 Preparado',ruta:'🚚 En ruta'}[est]||'🚚 Despacho';
  const cls={sin:'b-muted',asignado:'b-info',preparado:'b-prep',ruta:'b-warn'}[est]||'b-muted';
  return `<div><span class="badge ${cls}" style="${st}">${txt}${quien&&est!=='sin'?' · '+escHtml(quien):''}</span></div>`;
}
window.badgeEntregaHTML=badgeEntregaHTML;
// Hora en que se marcó entregado (la guarda el celular del piloto al
// entregar, en entregaInfo.fecha). Hoy → "hoy 10:17"; otro día → "05-12-2026 10:17".
function horaEntregaTxt(d){
  const f=d&&d.entregaInfo&&d.entregaInfo.fecha; if(!f)return '';
  const t=fdatehora(f); if(!t||t==='—')return '';
  return fechaLocalDe(f)===fechaHoyGT()?'hoy '+t.slice(11):t;
}
window.horaEntregaTxt=horaEntregaTxt;
// ── Fecha programada (entregas y paradas) y nota para el repartidor ──
// Sin fecha = "para hoy / ya" (como funcionaba siempre).
function _fechaProg(x){ const f=x&&(x.fechaEntrega||x.fecha); return f?String(f).slice(0,10):null; }
// ¿Va en la ruta de HOY? Sin fecha, la de hoy o una atrasada (pendiente).
function _delDia(x){ const f=_fechaProg(x); return !f||f<=fechaHoyGT(); }
function _fmtFechaProg(f){ if(!f)return ''; const dia=['Dom','Lun','Mar','Mié','Jue','Vie','Sáb'][new Date(f+'T12:00:00').getDay()]; return dia+' '+f.slice(8,10)+'-'+f.slice(5,7)+'-'+f.slice(0,4); }
// Etiqueta de fecha: Hoy / día programado / ⚠ Atrasada (si ya pasó sin hacerse).
// Día en que la entrega / parada TOCABA: la fecha programada o, si no tiene,
// el día en que se creó (factura: el de certificación). Pedido de logística:
// lo que no se hizo ese día sale al día siguiente resaltado en ROJO.
function _fechaDebida(x){
  const f=_fechaProg(x); if(f)return f;
  const c=x&&(x.fechaCertificacion||x.creada); return c?fechaLocalDe(c):null;
}
function _diasAtrasada(x){ const f=_fechaDebida(x), hoy=fechaHoyGT(); return (f&&f<hoy)?Math.round((new Date(hoy+'T12:00:00')-new Date(f+'T12:00:00'))/864e5):0; }
window._diasAtrasada=_diasAtrasada;
function fechaProgHTML(x,hecha){
  const hoy=fechaHoyGT(), st='font-size:10px;margin-top:3px;display:inline-block;white-space:nowrap';
  const at=hecha?0:_diasAtrasada(x);
  if(at)return `<div><span class="badge b-danger" style="${st}">⚠ Atrasada · ${at===1?'1 día':at+' días'} · tocaba ${_fmtFechaProg(_fechaDebida(x))}</span></div>`;
  const f=_fechaProg(x); if(!f)return '';
  if(f===hoy)return `<div><span class="badge b-ok" style="${st}">📅 Hoy</span></div>`;
  return `<div><span class="badge b-info" style="${st}">📅 ${_fmtFechaProg(f)}</span></div>`;
}
// Nota para el repartidor, en ROJO para que se vea (pedido de logística).
function notaRojaHTML(t){ return t?`<div style="font-size:11.5px;font-weight:700;color:var(--danger);margin-top:3px;white-space:normal">📝 ${escHtml(t)}</div>`:''; }
window.fechaProgHTML=fechaProgHTML; window.notaRojaHTML=notaRojaHTML; window._delDia=_delDia;
// Comprobante de entrega (quién llevó, cuándo, quién recibió, cómo pagó,
// firma y foto). La firma/foto se trae de la tabla aparte al abrir.
async function verComprobanteEntrega(id){
  const d=documentos.find(x=>x.id===id); if(!d||!d.entregaInfo||estadoEntrega(d)!=='entregado'){toast('Sin comprobante de entrega',null,true);return;}
  if(d.entregaInfo.evidencia&&typeof traerEvidenciaEntrega==='function')await traerEvidenciaEntrega(d);
  const ref=d.serie?d.serie+'-'+d.numeroDte:refPed(d);
  openMod('Comprobante de entrega · '+ref,
    `<p style="font-size:12.5px;color:var(--muted);margin-bottom:4px">${escHtml(d.clienteComercial||d.clienteNombre||'')} · ${money(d.totales.total)}</p>`+
    (typeof reciboEntregaHTML==='function'?reciboEntregaHTML(d):''),
    ()=>closeMod());
  $('#m-save').textContent='Cerrar';$('#m-save').className='btn btn-ghost';
}
window.verComprobanteEntrega=verComprobanteEntrega;
function dirEntrega(d){
  const cli=clientes.find(c=>c.id===d.clienteId);
  return cli?.direccion||'—';
}
// ---- Navegación de la ruta en Google Maps ----
// Una "parada" es el pin del cliente si lo tiene; si no, su dirección de texto.
function _rutaParadaDe(d){
  const c=clientes.find(x=>x.id===d.clienteId);
  if(c&&c.lat!=null&&c.lng!=null)return Number(c.lat)+','+Number(c.lng);
  const dir=(c&&c.direccion&&String(c.direccion).toLowerCase()!=='ciudad')?String(c.direccion).trim():'';
  return dir?dir+', Guatemala':null;
}
// Ubicación de una parada manual para navegar: pin, o su dirección.
function _locParadaManual(p){ if(p.lat!=null&&p.lng!=null)return Number(p.lat)+','+Number(p.lng); const dir=(p.direccion||'').trim(); return dir?dir+', Guatemala':null; }
// Abre en Google Maps una lista de ubicaciones (ya ordenadas). Punto de salida =
// LA UBICACIÓN ACTUAL del teléfono (origen vacío → ".../dir//...").
function _abrirMapsLocs(locs){
  const paradas=(locs||[]).filter(Boolean);
  if(!paradas.length){toast('Sin ubicaciones','No hay paradas con pin ni dirección para navegar. Ubicá a los clientes primero.',true);return;}
  if(paradas.length>22)toast('Ruta larga','Google Maps abre hasta 22 paradas más tu ubicación; se abren las primeras 22.',false);
  const stops=paradas.slice(0,22);
  window.open('https://www.google.com/maps/dir/'+['',...stops].map(encodeURIComponent).join('/'),'_blank');
}
// Combina entregas + paradas manuales de un piloto, en orden de ruta, y las abre.
function _abrirRutaPiloto(docs,paradas){
  const combinada=[
    ...(docs||[]).map(d=>({ord:d.ordenRuta??999,loc:_rutaParadaDe(d)})),
    ...(paradas||[]).map(p=>({ord:p.ordenRuta??999,loc:_locParadaManual(p)}))
  ].sort((a,b)=>a.ord-b.ord);
  _abrirMapsLocs(combinada.map(x=>x.loc));
}
// Compat: navegar sólo una lista de entregas.
function abrirRutaMaps(docs){ _abrirRutaPiloto(docs,[]); }
window.abrirRutaMaps=abrirRutaMaps;
// Desde Despachos: navega la ruta (entregas + paradas) del piloto elegido en el filtro.
function abrirRutaDespachos(){
  const fPiloto=($('#desp-piloto')||{}).value||'';
  if(!fPiloto){toast('Elegí un piloto','Seleccioná un piloto en el filtro para navegar su ruta.',false);return;}
  const lista=docsDespachables().filter(d=>String(d.pilotoId||'')===fPiloto&&estadoEntrega(d)!=='entregado'&&_delDia(d));
  const paradas=(typeof _paradasPiloto==='function')?_paradasPiloto(fPiloto):[];
  if(!lista.length&&!paradas.length){toast('Sin entregas','Ese piloto no tiene entregas ni paradas pendientes.',false);return;}
  _abrirRutaPiloto(lista,paradas);
}
window.abrirRutaDespachos=abrirRutaDespachos;

// ---- Horarios de entrega (hora límite por cliente) ----
// Hora límite del cliente de un documento, en minutos desde medianoche (o Infinity).
function _horaLimMinDoc(d){
  const c=clientes.find(x=>x.id===d.clienteId);
  const s=c&&c.horaLimiteEntrega;
  if(!s||!/^\d{1,2}:\d{2}$/.test(s))return Infinity;
  const [h,m]=s.split(':').map(Number); return h*60+m;
}
function _horaLimTxtDoc(d){const c=clientes.find(x=>x.id===d.clienteId);return (c&&c.horaLimiteEntrega)||'';}
// Entregas EN RIESGO: una con hora límite que quedó después de otra con hora más
// floja (o sea, la ruta la visita tarde). Devuelve un Set de ids en riesgo.
function _riesgosHora(lista){
  const risk=new Set(); let maxAntes=-1;
  (lista||[]).slice().sort((a,b)=>(a.ordenRuta??999)-(b.ordenRuta??999)).forEach(d=>{
    const hlm=_horaLimMinDoc(d);
    if(hlm<Infinity){ if(hlm<maxAntes)risk.add(d.id); if(hlm>maxAntes)maxAntes=hlm; }
  });
  return risk;
}
// Etiqueta "⏰ antes de HH:MM" para una entrega (roja si está en riesgo).
function _horaBadge(d,riskSet){
  const t=_horaLimTxtDoc(d); if(!t)return '';
  const enRiesgo=riskSet&&riskSet.has(d.id);
  const col=enRiesgo?'var(--danger)':'var(--warn)';
  return `<span title="${enRiesgo?'Quedó tarde en la ruta para su hora límite':'Hora límite de entrega'}" style="display:inline-flex;align-items:center;gap:3px;font-size:11px;font-weight:700;color:${col};white-space:nowrap">⏰ antes de ${t}${enRiesgo?' ⚠':''}</span>`;
}
// Etiqueta "🕐 llega ~HH:MM" (hora estimada de llegada). Roja si se pasa de la hora límite.
function _etaBadge(d){
  const eta=d.etaEntrega; if(!eta)return '';
  const dlm=_horaLimMinDoc(d), em=_parseMinHora(eta);
  const tarde=dlm<Infinity&&em!=null&&em>dlm+0.001;
  return `<span title="Hora estimada de llegada" style="font-size:11px;color:${tarde?'var(--danger)':'var(--muted)'};white-space:nowrap">🕐 llega ~${eta}${tarde?' (tarde)':''}</span>`;
}
// ---- Orden de ruta POR CERCANÍA (vecino más cercano desde la bodega) ----
// Distancia aproximada en km entre dos puntos {lat,lng} (fórmula de Haversine).
function _distKm(a,b){
  if(!a||!b||a.lat==null||b.lat==null)return Infinity;
  const R=6371, rad=Math.PI/180;
  const dLat=(b.lat-a.lat)*rad, dLng=(b.lng-a.lng)*rad;
  const s=Math.sin(dLat/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin(dLng/2)**2;
  return 2*R*Math.asin(Math.min(1,Math.sqrt(s)));
}
// Hora "HH:MM" ↔ minutos desde medianoche.
function _parseMinHora(s){ if(!s||!/^\d{1,2}:\d{2}$/.test(s))return null; const [h,m]=s.split(':').map(Number); return h*60+m; }
function _minToHora(m){ if(m==null||!isFinite(m))return ''; m=Math.round(m); const h=Math.floor(m/60)%24, mm=((m%60)+60)%60; return String(h).padStart(2,'0')+':'+String(mm).padStart(2,'0'); }
// Velocidad urbana promedio para estimar minutos cuando no hay datos de Google.
const _VEL_CIUDAD_KMH=22;
// Matriz de tiempos (minutos) por LÍNEA RECTA — respaldo si Google no está.
function _matrizTiemposRecta(puntos){
  const N=puntos.length, M=Array.from({length:N},()=>new Array(N).fill(0));
  for(let i=0;i<N;i++)for(let j=0;j<N;j++)M[i][j]= i===j?0:(_distKm(puntos[i],puntos[j])/_VEL_CIUDAD_KMH*60);
  return M;
}
// Matriz de tiempos REALES de manejo (minutos) con OpenRouteService (GRATIS).
// Un solo POST devuelve la matriz NxN completa (calles reales, OpenStreetMap).
// Devuelve NxN o null si no se pudo (sin key, error de red, respuesta inválida).
async function _matrizTiemposORS(puntos){
  const N=puntos.length;
  if(N<2||N>50)return null; // el plan gratis admite hasta 50 puntos por matriz
  if(typeof ORS_API_KEY==='undefined'||!ORS_API_KEY)return null;
  const locations=puntos.map(p=>[Number(p.lng),Number(p.lat)]); // ORS usa [lng,lat]
  try{
    // api.openrouteservice.org dejó de existir el 24-11-2026 (responde 410):
    // ahora vive en api.heigit.org. Misma llave.
    const res=await fetch('https://api.heigit.org/openrouteservice/v2/matrix/driving-car',{
      method:'POST',
      headers:{'Authorization':ORS_API_KEY,'Content-Type':'application/json'},
      body:JSON.stringify({locations,metrics:['duration']})
    });
    if(!res.ok)return null;
    const data=await res.json();
    const dur=data&&data.durations;
    if(!Array.isArray(dur)||dur.length!==N)return null;
    const M=Array.from({length:N},()=>new Array(N).fill(null));
    for(let i=0;i<N;i++)for(let j=0;j<N;j++){
      const v=dur[i]&&dur[i][j];
      M[i][j]=(v!=null)?(v/60):(_distKm(puntos[i],puntos[j])/_VEL_CIUDAD_KMH*60);
    }
    return M;
  }catch(e){ return null; }
}
// Matriz de tiempos REALES de manejo (minutos) con Google Distance Matrix.
// Usa el tiempo TÍPICO por calles (SIN tráfico), a propósito: así factura en el
// tier "Essentials" de la Distance Matrix (10,000 gratis/mes, $5/1,000) en vez
// del "Advanced" con tráfico (5,000 gratis, $10/1,000). La diferencia real para
// un reparto en ciudad es de pocos minutos y el ahorro es grande.
// Devuelve NxN o null si no se pudo. Trocea para respetar el límite de elementos.
async function _matrizTiemposGoogle(puntos){
  const N=puntos.length;
  if(N<2||N>25)return null;
  if(typeof _cargarGoogleMaps!=='function')return null;
  if(typeof _gmapsAuthFail!=='undefined'&&_gmapsAuthFail)return null;
  let gm; try{ gm=await _cargarGoogleMaps(); }catch(e){ return null; }
  if(!gm||!gm.DistanceMatrixService)return null;
  const dest=puntos.map(p=>({lat:p.lat,lng:p.lng}));
  const perReq=Math.max(1,Math.floor(100/N)); // ≤100 elementos por consulta
  const M=Array.from({length:N},()=>new Array(N).fill(null));
  const svc=new gm.DistanceMatrixService();
  try{
    for(let start=0;start<N;start+=perReq){
      const idx=[],origins=[];
      for(let i=start;i<Math.min(start+perReq,N);i++){idx.push(i);origins.push({lat:puntos[i].lat,lng:puntos[i].lng});}
      const res=await new Promise(resolve=>{
        svc.getDistanceMatrix({origins,destinations:dest,travelMode:gm.TravelMode.DRIVING},(r,st)=>resolve(st==='OK'?r:null));
      });
      if(!res||!res.rows)return null;
      res.rows.forEach((row,ri)=>{const i=idx[ri];(row.elements||[]).forEach((el,j)=>{
        // Tiempo típico de manejo; si no vino, se estima por línea recta.
        const dur=el&&el.status==='OK'?el.duration:null;
        M[i][j]=dur?(dur.value/60):(_distKm(puntos[i],puntos[j])/_VEL_CIUDAD_KMH*60);
      });});
    }
  }catch(e){ return null; }
  return M;
}
// Tiempo total de manejo de un orden (índices de parada 0..N-1; matriz incluye bodega=0).
function _tiempoTotalRuta(orden,M){ let t=0,cur=0; for(const j of orden){t+=M[cur][j+1];cur=j+1;} return t; }
// ¿El orden respeta todas las horas límite? cuenta las tardías.
function _tardiosRuta(orden,M,dl,salida,serv){
  let t=salida,cur=0,tarde=0;
  for(const j of orden){const arr=t+M[cur][j+1]; if(dl[j]<Infinity&&arr>dl[j]+0.001)tarde++; t=arr+serv; cur=j+1;}
  return tarde;
}
// Nombre legible del motor de tiempos usado para optimizar (para avisar al usuario).
function _motorLbl(motor){
  return motor==='ors'?'OpenRouteService (gratis)':motor==='google'?'Google':'estimación en línea recta';
}
// "Stops" genéricos: entregas (por la ubicación de su cliente) y paradas
// manuales, unificados. Cada uno trae su punto (o null si no tiene ubicación),
// su hora límite y un callback aplicar(orden,eta) que graba el resultado.
function _construirStops(docs,paradas){
  const conPin=[],sinPin=[];
  (docs||[]).forEach(d=>{
    const c=clientes.find(x=>x.id===d.clienteId);
    const it={pt:(c&&c.lat!=null&&c.lng!=null)?{lat:Number(c.lat),lng:Number(c.lng)}:null,hlm:_horaLimMinDoc(d),
      aplicar:(n,eta)=>{d.ordenRuta=n;d.etaEntrega=eta;if(estadoEntrega(d)==='sin')d.estadoEntrega='asignado';if(typeof guardarDocumento==='function')guardarDocumento(d);}};
    it.ord=d.ordenRuta??999;
    (it.pt?conPin:sinPin).push(it);
  });
  (paradas||[]).forEach(p=>{
    const hl=_parseMinHora(p.horaLimite);
    const it={pt:(p.lat!=null&&p.lng!=null)?{lat:Number(p.lat),lng:Number(p.lng)}:null,hlm:(hl==null?Infinity:hl),
      aplicar:(n,eta)=>{p.ordenRuta=n;p.eta=eta;if(typeof guardarParadaRuta==='function')guardarParadaRuta(p);}};
    it.ord=p.ordenRuta??999;
    (it.pt?conPin:sinPin).push(it);
  });
  // Los que no tienen ubicación van al final, pero respetando el orden que
  // ya tenían (no se mezclan al azar).
  sinPin.sort((a,b)=>(a.ord??999)-(b.ord??999));
  return {conPin,sinPin};
}
// Orden por CERCANÍA PURA: vecino más cercano desde la bodega, por distancia en
// línea recta. Es simple, predecible e instantáneo (no llama a Google) y va de
// la más cercana a la más lejana. Los HORARIOS no reordenan acá: solo avisan
// (la lista pinta en rojo la entrega que quedó tarde para su hora límite).
// La ETA es una estimación (a ~22 km/h) para que igual se vea la hora de llegada.
// Devuelve {n, motor:'cercania'}.
function _ordenarCercaniaPura(docs,paradas){
  const bod=(typeof SEFE_BODEGA!=='undefined')?SEFE_BODEGA:null;
  if(!bod||bod.lat==null){toast('Falta la bodega','Configurá el punto de la bodega para ordenar la ruta.',true);return {n:0};}
  const {conPin,sinPin}=_construirStops(docs,paradas);
  if(!conPin.length){
    if(!sinPin.length){toast('Sin ubicaciones','No hay paradas con pin para ordenar. Ubicá a los clientes primero.',true);return {n:0};}
    let nn=1; sinPin.forEach(it=>it.aplicar(nn++,null)); return {n:0,motor:'cercania'};
  }
  const salida=_parseMinHora((typeof SEFE_REPARTO!=='undefined'&&SEFE_REPARTO.salida))||510;
  const serv=(typeof SEFE_REPARTO!=='undefined'&&SEFE_REPARTO.minPorEntrega)||20;
  const rest=conPin.slice(); let cur={lat:bod.lat,lng:bod.lng}, n=1, t=salida;
  while(rest.length){
    let bi=0,bd=Infinity;
    for(let i=0;i<rest.length;i++){const d=_distKm(cur,rest[i].pt); if(d<bd){bd=d;bi=i;}}
    const x=rest.splice(bi,1)[0];
    t+=bd/_VEL_CIUDAD_KMH*60; // manejo estimado hasta esa parada
    x.aplicar(n++, _minToHora(t));
    t+=serv; cur=x.pt;
  }
  sinPin.forEach(it=>it.aplicar(n++,null)); // sin ubicación: al final, sin ETA
  return {n:conPin.length, motor:'cercania'};
}
// Numera las entregas armando el MEJOR orden posible considerando los HORARIOS y
// los tiempos de manejo reales (Google, con respaldo de línea recta). Calcula la
// hora estimada de llegada (ETA) a cada parada = salida + manejo + minutos/entrega.
// Heurística: inserción por urgencia + mejora 2-opt (respetando las horas límite).
// Devuelve {n, motor:'ors'|'google'|'recta', tarde}.
async function _ordenarPorCercania(docs,paradas){
  const bod=(typeof SEFE_BODEGA!=='undefined')?SEFE_BODEGA:null;
  if(!bod||bod.lat==null){toast('Falta la bodega','Configurá el punto de la bodega para ordenar la ruta.',true);return {n:0};}
  const {conPin,sinPin}=_construirStops(docs,paradas);
  if(!conPin.length){ // nada con ubicación: sólo numerar lo que haya (paradas sin pin, etc.)
    if(!sinPin.length){toast('Sin ubicaciones','No hay paradas con pin para ordenar. Ubicá a los clientes primero.',true);return {n:0};}
    let nn=1; sinPin.forEach(it=>it.aplicar(nn++,null)); return {n:0,motor:'recta',tarde:0};
  }
  const N=conPin.length;
  const puntos=[{lat:bod.lat,lng:bod.lng},...conPin.map(x=>x.pt)]; // 0 = bodega
  // Motor de tiempos: ORS (gratis, calles reales) y, si falla, línea recta.
  // Google Distance Matrix ya NO se usa (cobra): decisión de Juanjo 27-11-2026.
  let M=await _matrizTiemposORS(puntos), motor='ors';
  if(!M){ M=_matrizTiemposRecta(puntos); motor='recta'; }
  const salida=_parseMinHora((typeof SEFE_REPARTO!=='undefined'&&SEFE_REPARTO.salida))||510;
  const serv=(typeof SEFE_REPARTO!=='undefined'&&SEFE_REPARTO.minPorEntrega)||20;
  const URGENTE=45; // min de holgura por debajo de los cuales se rushea el horario
  const dl=conPin.map(x=>x.hlm);
  // 1) Construcción golosa: en cada paso, si alguien está por vencer su hora, ir a
  //    ese; si todos van holgados, ir al más cercano en tiempo.
  const usados=new Array(N).fill(false); let cur=0,t=salida; const orden=[];
  for(let k=0;k<N;k++){
    const cand=[];
    for(let j=0;j<N;j++){ if(usados[j])continue; const arr=t+M[cur][j+1]; cand.push({j,arr,slack:dl[j]-arr}); }
    // Si ALGUIEN está por vencer su hora (holgura chica o ya en riesgo), se atiende
    // al más urgente (menor holgura). Si todos van holgados, se va al más cercano.
    const minSlack=Math.min(...cand.map(c=>c.slack));
    let pick;
    if(minSlack<URGENTE){ cand.sort((a,b)=>a.slack-b.slack||a.arr-b.arr); pick=cand[0]; }
    else { cand.sort((a,b)=>a.arr-b.arr); pick=cand[0]; }
    usados[pick.j]=true; orden.push(pick.j); t=pick.arr+serv; cur=pick.j+1;
  }
  // 2) Mejora 2-opt: reversa segmentos si baja el tiempo total y NO agrega tardíos.
  let mejor=orden.slice(), mejorTardios=_tardiosRuta(mejor,M,dl,salida,serv), mejorT=_tiempoTotalRuta(mejor,M);
  let cambió=true, vueltas=0;
  while(cambió && vueltas<30){
    cambió=false; vueltas++;
    for(let i=0;i<N-1;i++)for(let k=i+1;k<N;k++){
      const cand=mejor.slice(0,i).concat(mejor.slice(i,k+1).reverse(),mejor.slice(k+1));
      const ct=_tiempoTotalRuta(cand,M), ctar=_tardiosRuta(cand,M,dl,salida,serv);
      if(ctar<mejorTardios || (ctar===mejorTardios && ct<mejorT-0.001)){ mejor=cand; mejorT=ct; mejorTardios=ctar; cambió=true; }
    }
  }
  // 3) Recalcular ETAs del orden final y numerar (entregas y paradas por igual).
  let tt=salida, c2=0, n=1, tarde=0;
  mejor.forEach(j=>{
    const arr=tt+M[c2][j+1]; const x=conPin[j];
    if(x.hlm<Infinity&&arr>x.hlm+0.001)tarde++;
    x.aplicar(n++, _minToHora(arr));
    tt=arr+serv; c2=j+1;
  });
  sinPin.forEach(it=>it.aplicar(n++,null));
  return {n:N, motor, tarde};
}
// Paradas manuales pendientes de un piloto.
// Sólo las del día (sin fecha, hoy o atrasadas): las programadas para otro día
// no entran al orden, la navegación ni a Mis entregas hasta que llegue su día.
// Qué día de ruta se ordena desde Despachos, según el filtro de fecha:
//  · "Mañana" o "Elegir un día…" → las de ESE día (programadas para ese día).
//  · "Ruta de hoy" → las de hoy + atrasadas (como siempre).
//  · "Todas las fechas" → hoy + atrasadas; si no hay nada, el próximo día
//    que tenga entregas (así se puede ordenar lo que se facturó hoy para
//    entregar mañana).
// Devuelve {dia:null|'AAAA-MM-DD', docs, pars}.
function _despManana(){const d=new Date(fechaHoyGT()+'T12:00:00');d.setDate(d.getDate()+1);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function _rutaParaOrdenar(pid){
  const v=($('#desp-fecha')||{}).value||'';
  const docsP=docsDespachables().filter(d=>String(d.pilotoId||'')===String(pid)&&estadoEntrega(d)!=='entregado');
  const parsP=(typeof paradasRuta!=='undefined'?paradasRuta:[]).filter(p=>String(p.pilotoId||'')===String(pid)&&!p.hecha);
  const deDia=dia=>({dia,docs:docsP.filter(d=>_fechaProg(d)===dia),pars:parsP.filter(p=>_fechaProg(p)===dia)});
  if(v==='manana'||v==='dia')return deDia(_despVehFecha());
  const hoy={dia:null,docs:docsP.filter(d=>_delDia(d)),pars:parsP.filter(p=>_delDia(p))};
  if(v==='hoy'||hoy.docs.length||hoy.pars.length)return hoy;
  const futuras=[...docsP,...parsP].map(x=>_fechaProg(x)).filter(f=>f&&f>fechaHoyGT()).sort();
  return futuras.length?deDia(futuras[0]):hoy;
}
function _paradasPiloto(pid){ return (typeof paradasRuta!=='undefined'?paradasRuta:[]).filter(p=>String(p.pilotoId||'')===String(pid)&&!p.hecha&&_delDia(p)); }
// Desde Despachos: ordena la ruta por CERCANÍA PURA (de la más cercana a la más
// lejana desde la bodega). Predecible e instantáneo. Para el orden inteligente
// con tiempos de Google y horas límite está el "Optimizar" al asignar.
function ordenarCercaniaDespachos(pidArg){
  const fPiloto=(pidArg!=null&&pidArg!=='')?String(pidArg):(($('#desp-piloto')||{}).value||'');
  if(!fPiloto){toast('Elegí un piloto','Seleccioná un piloto en el filtro para ordenar su ruta.',false);return;}
  const _r=_rutaParaOrdenar(fPiloto);
  const lista=_r.docs, paradas=_r.pars;
  if(!lista.length&&!paradas.length){toast('Sin entregas','Ese piloto no tiene entregas ni paradas pendientes'+(_r.dia?' para el '+fdate(_r.dia+'T12:00:00'):'')+'.',false);return;}
  // ¿Cuántas tienen ubicación en el mapa? Solo esas se pueden ordenar por
  // cercanía; si faltan, avisar antes (si no, la única con pin queda #1).
  const _conPin=lista.filter(d=>{const c=clientes.find(x=>x.id===d.clienteId);return c&&c.lat!=null&&c.lng!=null;}).length+paradas.filter(p=>p.lat!=null&&p.lng!=null).length;
  const _total=lista.length+paradas.length;
  if(_conPin<_total&&!window._cercaniaConfirmada){
    const sinU=_total-_conPin;
    if(_conPin===0){toast('Nadie tiene ubicación','Ninguna de las '+_total+' paradas de este piloto tiene ubicación en el mapa. Usá "↕ Ordenar ruta" para ponerlas a mano.',true);return;}
    confirmar('Ordenar por cercanía',
      `Solo <b>${_conPin} de ${_total}</b> paradas tienen ubicación en el mapa. Esas van primero (de la más cercana a la más lejana) y las otras <b>${sinU}</b> quedan al final, en el orden que ya tenían.<br><br>Si preferís ponerlas a mano, cancelá y usá <b>↕ Ordenar ruta</b>.`,
      'Ordenar igual',()=>{window._cercaniaConfirmada=true;try{ordenarCercaniaDespachos(fPiloto);}finally{window._cercaniaConfirmada=false;}});
    return;
  }
  const {n}=_ordenarCercaniaPura(lista,paradas);
  if(n){
    logAudit('Ruta ordenada por cercanía',n+' paradas');
    renderDespachos();
    toast('🧭 Ruta ordenada por cercanía',n+' paradas, de la más cercana a la más lejana. Revisá los ⏰ en rojo por si alguna quedó tarde para su hora.');
  }
}
window.ordenarCercaniaDespachos=ordenarCercaniaDespachos;
// Desde Mis entregas: navega la ruta del piloto que se está viendo (sin entregados).
function abrirRutaMisEntregas(){
  const pid=_pidMisEntregas();
  if(pid==null){toast('Elegí un piloto','Seleccioná un piloto para navegar su ruta.',false);return;}
  const mias=docsDespachables().filter(d=>d.pilotoId===pid&&estadoEntrega(d)!=='entregado'&&_delDia(d));
  _abrirRutaPiloto(mias,_paradasPiloto(pid));
}
window.abrirRutaMisEntregas=abrirRutaMisEntregas;

// ---- Asignación MASIVA (marcar varias entregas y asignarlas de una) ----
let _despSel=new Set();
window.despToggleSel=function(id,checked){id=Number(id);if(checked)_despSel.add(id);else _despSel.delete(id);_despActualizarBulk();};
window.despSelAll=function(checked){document.querySelectorAll('#t-despachos input.desp-chk').forEach(cb=>{const id=Number(cb.dataset.id);cb.checked=checked;if(checked)_despSel.add(id);else _despSel.delete(id);});_despActualizarBulk();};
function _despActualizarBulk(){
  const n=_despSel.size;
  const btn=document.getElementById('desp-bulk-btn');
  if(btn){btn.style.display=n?'':'none';btn.textContent='Asignar '+n+' seleccionada'+(n!==1?'s':'');}
  // Botón "Quitar asignación": aparece si alguna de las marcadas tiene piloto.
  const bd=document.getElementById('desp-bulk-desasig');
  if(bd){const asig=[..._despSel].map(id=>documentos.find(d=>d.id===id)).filter(d=>d&&d.pilotoId!=null).length;bd.style.display=asig?'':'none';bd.textContent='Quitar asignación ('+asig+')';}
  // Botón "Marcar entregadas": aparece si alguna de las marcadas todavía no está entregada.
  const bf=document.getElementById('desp-bulk-fecha');
  if(bf){const np=[..._despSel].map(id=>documentos.find(d=>d.id===id)).filter(d=>d&&estadoEntrega(d)!=='entregado').length;bf.style.display=np?'':'none';bf.textContent='📅 Programar fecha ('+np+')';}
  const bq=document.getElementById('desp-bulk-quitar');
  if(bq){const sinA=[..._despSel].map(id=>documentos.find(d=>d.id===id)).filter(d=>d&&estadoEntrega(d)==='sin').length;bq.style.display=sinA?'':'none';bq.textContent='✕ Quitar de Despachos ('+sinA+')';}
  const be=document.getElementById('desp-bulk-entregar');
  if(be){const pend=[..._despSel].map(id=>documentos.find(d=>d.id===id)).filter(d=>d&&estadoEntrega(d)!=='entregado').length;be.style.display=pend?'':'none';be.textContent='✓ Marcar entregadas ('+pend+')';}
}
// Desasignar (quitar piloto + ruta) las entregas marcadas — vuelven a "Sin asignar".
function desasignarMasivo(){
  if(!canAsignarPiloto()){toast('Sin permiso','Solo Logística puede desasignar entregas',true);return;}
  const asignadas=[..._despSel].map(id=>documentos.find(d=>d.id===id)).filter(d=>d&&d.pilotoId!=null);
  if(!asignadas.length){toast('Nada que desasignar','Ninguna de las marcadas está asignada a un piloto.',false);return;}
  confirmar('Desasignar entregas','Vas a quitar el piloto y la ruta de '+asignadas.length+' entrega(s). Vuelven a "Sin asignar" (no se borran).','Desasignar',()=>{
    asignadas.forEach(d=>{d.pilotoId=null;d.estadoEntrega='sin';d.ordenRuta=null;d.etaEntrega=null;d.preparacion=null;if(typeof guardarDocumento==='function')guardarDocumento(d);});
    logAudit('Entregas desasignadas (masivo)',asignadas.length+' entregas');
    _despSel.clear();renderDespachos();
    toast('✓ '+asignadas.length+' desasignada'+(asignadas.length!==1?'s':''),'Volvieron a Sin asignar.');
  });
}
window.desasignarMasivo=desasignarMasivo;
// Sacar de Despachos (la factura NO va a domicilio: mostrador, la recoge el
// cliente, otro transporte…). No se borra ni se anula: sólo deja de ser
// "para despacho". Se puede volver a mandar desde Documentos → Acciones →
// "Enviar a despacho". Sólo las que todavía no salieron (sin piloto o sin
// avance): una asignada primero se desasigna.
function _quitarDespachoDoc(d){
  d.paraDespacho=false; d.estadoEntrega='sin'; d.pilotoId=null; d.ordenRuta=null; d.etaEntrega=null;
  if(typeof guardarDocumento==='function')guardarDocumento(d);
}
function quitarDeDespacho(id){
  if(!canAsignarPiloto()){toast('Sin permiso','Solo Logística puede sacar documentos de Despachos',true);return;}
  const d=documentos.find(x=>x.id===id); if(!d)return;
  const ref=d.serie?d.serie+'-'+d.numeroDte:refPed(d);
  confirmar('Quitar de Despachos','<b>'+ref+'</b> · '+(d.clienteComercial||d.clienteNombre)+'<br>No va a domicilio: sale de Despachos. <b>No se borra ni se anula</b> la factura. Si te equivocaste, la volvés a mandar desde Documentos → Acciones → "Enviar a despacho".','Quitar',()=>{
    _quitarDespachoDoc(d);
    _despSel.delete(id);
    logAudit('Quitada de Despachos',ref+' · '+(d.clienteComercial||d.clienteNombre));
    renderDespachos();
    toast('Quitada de Despachos',ref);
  });
}
window.quitarDeDespacho=quitarDeDespacho;
function quitarDespachoMasivo(){
  if(!canAsignarPiloto()){toast('Sin permiso','Solo Logística puede sacar documentos de Despachos',true);return;}
  const sel=[..._despSel].map(id=>documentos.find(d=>d.id===id)).filter(d=>d&&estadoEntrega(d)==='sin');
  if(!sel.length){toast('Nada que quitar','Marcá documentos "Sin asignar". Los asignados primero se desasignan.',false);return;}
  confirmar('Quitar de Despachos','Vas a sacar <b>'+sel.length+'</b> documento(s) de Despachos (no van a domicilio). <b>No se borran ni se anulan.</b> Se pueden volver a mandar desde Documentos → Acciones → "Enviar a despacho".','Quitar '+sel.length,()=>{
    sel.forEach(d=>{_quitarDespachoDoc(d);_despSel.delete(d.id);});
    logAudit('Quitadas de Despachos (masivo)',sel.length+' documentos: '+sel.map(d=>d.serie?d.serie+'-'+d.numeroDte:refPed(d)).join(', '));
    renderDespachos();
    toast('✓ '+sel.length+' quitada'+(sel.length!==1?'s':'')+' de Despachos','Siguen como facturas normales.');
  });
}
window.quitarDespachoMasivo=quitarDespachoMasivo;
// Programar el DÍA de entrega sin asignar repartidor todavía (p. ej. facturas
// que se van a entregar la otra semana). El repartidor la ve recién ese día.
function _mananaGT(){const d=new Date(fechaHoyGT()+'T12:00:00');d.setDate(d.getDate()+1);return d.toISOString().slice(0,10);}
function _modalFechaDespacho(titulo,sub,fIni,notaIni,conNota,alGuardar){
  openMod(titulo,`
    <p style="font-size:12.5px;color:var(--muted);margin-bottom:12px">${sub}</p>
    <div class="row"><div><label>Fecha de entrega</label><input id="pf-fecha" type="date" value="${fIni}" style="max-width:200px"></div></div>
    ${conNota?`<div class="row"><div><label>Nota para el repartidor <span style="color:var(--muted);font-weight:400">(opcional · sale en rojo)</span></label><input id="pf-nota" value="${escHtml(notaIni||'')}" placeholder="Ej. cobrar cheque · entregar en bodega trasera"></div></div>`:''}
    <div class="note n-ok" style="margin-bottom:0"><svg viewBox="0 0 24 24"><path d="M12 16v-4M12 8h.01"/><circle cx="12" cy="12" r="10"/></svg><span>Queda en Despachos con su fecha. El repartidor la ve en "Mis entregas" recién ese día. Para quitar la fecha (entregar ya), dejala vacía.</span></div>`,
    ()=>{const f=$('#pf-fecha').value||null; alGuardar(f,conNota?(($('#pf-nota').value||'').trim()):null);});
}
function programarFechaDespacho(id){
  if(!canAsignarPiloto()){toast('Sin permiso','Solo Logística programa entregas',true);return;}
  const d=documentos.find(x=>x.id===id); if(!d)return;
  const ref=d.serie?d.serie+'-'+d.numeroDte:refPed(d);
  _modalFechaDespacho('📅 Programar entrega · '+ref,escHtml(d.clienteComercial||d.clienteNombre||'')+' · '+money(d.totales.total),_fechaProg(d)||_mananaGT(),d.notaEntrega,true,(f,nota)=>{
    d.fechaEntrega=f; d.notaEntrega=nota||'';
    if(typeof guardarDocumento==='function')guardarDocumento(d);
    logAudit('Entrega programada',ref+' · '+(d.clienteComercial||d.clienteNombre||'')+' · '+(f?_fmtFechaProg(f):'sin fecha (ya)'));
    closeMod();renderDespachos();
    toast('📅 Entrega programada',ref+' · '+(f?_fmtFechaProg(f):'para ya'));
  });
}
window.programarFechaDespacho=programarFechaDespacho;
function programarFechaMasivo(){
  if(!canAsignarPiloto()){toast('Sin permiso','Solo Logística programa entregas',true);return;}
  const sel=[..._despSel].map(id=>documentos.find(d=>d.id===id)).filter(d=>d&&estadoEntrega(d)!=='entregado');
  if(!sel.length){toast('Nada que programar','Marcá con el check las entregas.',false);return;}
  _modalFechaDespacho('📅 Programar '+sel.length+' entrega'+(sel.length!==1?'s':''),'Se pone la misma fecha a las '+sel.length+' seleccionadas (no cambia el repartidor).',_mananaGT(),'',false,(f)=>{
    sel.forEach(d=>{d.fechaEntrega=f;if(typeof guardarDocumento==='function')guardarDocumento(d);});
    logAudit('Entregas programadas (masivo)',sel.length+' entregas · '+(f?_fmtFechaProg(f):'sin fecha (ya)'));
    _despSel.clear();closeMod();renderDespachos();
    toast('📅 '+sel.length+' programada'+(sel.length!==1?'s':''),f?_fmtFechaProg(f):'para ya');
  });
}
window.programarFechaMasivo=programarFechaMasivo;
// Marcar como ENTREGADAS las entregas marcadas — salen de Despachos. Limpieza
// masiva: NO registra pagos ni pide firma (los saldos quedan igual); para eso
// está el "Marcar entregado" individual de Mis entregas.
function marcarEntregadosMasivo(){
  if(!canAsignarPiloto()){toast('Sin permiso','Solo Logística puede marcar entregas',true);return;}
  const sel=[..._despSel].map(id=>documentos.find(d=>d.id===id)).filter(d=>d&&estadoEntrega(d)!=='entregado'&&d.estado!=='anulada');
  if(!sel.length){toast('Nada que marcar','Marcá con el check las entregas que querés dar por entregadas.',false);return;}
  confirmar('Marcar entregadas','Vas a dar por <b>entregadas</b> '+sel.length+' entrega(s) y van a salir de Despachos. <b>No registra pagos</b> (los saldos quedan igual); si necesitás registrar el cobro, usá "Marcar entregado" en Mis entregas.','Marcar entregadas',()=>{
    const fecha=new Date().toISOString();
    sel.forEach(d=>{
      d.estadoEntrega='entregado';
      const _int=(d.entregaInfo&&Array.isArray(d.entregaInfo.intentos))?d.entregaInfo.intentos:null;
      const _parcPrev=(typeof _parcialesDe==='function')?_parcialesDe(d):[];
      d.entregaInfo={fecha,modo:'masivo',piloto:currentUser,nota:'Marcado entregado en masa'};
      if(_int&&_int.length)d.entregaInfo.intentos=_int;
      if(typeof _parcialesDe==='function'&&_parcPrev.length)d.entregaInfo.parciales=_parcPrev;
      logAudit('Entrega marcada (masiva)',(d.serie?d.serie+'-'+d.numeroDte:refPed(d))+' · '+(d.clienteComercial||d.clienteNombre));
      if(typeof guardarDocumento==='function')guardarDocumento(d);
    });
    _despSel.clear();renderDespachos();
    toast('✓ '+sel.length+' marcada'+(sel.length!==1?'s':'')+' entregada'+(sel.length!==1?'s':''),'Salieron de Despachos.');
  });
}
window.marcarEntregadosMasivo=marcarEntregadosMasivo;
// Desasignar una entrega (fila) — quita piloto y ruta, vuelve a "Sin asignar".
function desasignarDespacho(id){
  const d=documentos.find(x=>x.id===id); if(!d)return;
  if(!canAsignarPiloto()){toast('Sin permiso',null,true);return;}
  if(d.pilotoId==null){toast('No está asignada',null,false);return;}
  d.pilotoId=null;d.estadoEntrega='sin';d.ordenRuta=null;d.etaEntrega=null;d.preparacion=null;
  if(typeof guardarDocumento==='function')guardarDocumento(d);
  logAudit('Entrega desasignada',(d.serie?d.serie+'-'+d.numeroDte:('PED-'+padn(d.numero))));
  renderDespachos();
  toast('✓ Desasignada','Volvió a Sin asignar.');
}
window.desasignarDespacho=desasignarDespacho;

// ================= PARADAS MANUALES DE RUTA (banco, recolección, etc.) =================
// YA NO SE USA (27-11-2026): ubicar direcciones con Google cobra, y el
// buscador gratis de OpenRouteService ubica mal en Guatemala (p. ej. "Zona 10"
// → zona 4). Una parada sólo toma el pin del cliente elegido; si no, queda
// sin ubicación (sale en la lista, no en el mapa). Se deja por referencia.
async function _geocodeGoogle(dir){
  if(!dir)return null;
  if(typeof _cargarGoogleMaps!=='function')return null;
  if(typeof _gmapsAuthFail!=='undefined'&&_gmapsAuthFail)return null;
  let gm; try{ gm=await _cargarGoogleMaps(); }catch(e){ return null; }
  if(!gm||!gm.Geocoder)return null;
  try{
    const g=new gm.Geocoder();
    const res=await new Promise(r=>g.geocode({address:dir+', Guatemala'},(x,st)=>r(st==='OK'&&x&&x[0]?x[0]:null)));
    if(!res)return null; const loc=res.geometry.location; return {lat:loc.lat(),lng:loc.lng()};
  }catch(e){ return null; }
}
// Motivos de una parada manual de ruta.
const PARADA_MOTIVOS=['Recolecta','Entrega','Instalación','Otro'];
const _PARADA_MOT_COLOR={'Recolecta':'#8a5a00;background:#fbecb4','Entrega':'#1e4d1b;background:#dcefd5','Instalación':'#1f4e79;background:#dbe8f5','Otro':'#555;background:#eee'};
// Etiqueta de color con el motivo ('' si la parada no tiene motivo: las viejas).
function paradaMotivoTag(p){
  const m=p&&p.motivo; if(!m)return '';
  const c=_PARADA_MOT_COLOR[m]||_PARADA_MOT_COLOR['Otro'];
  return `<span style="display:inline-block;font-size:10.5px;font-weight:700;padding:1px 7px;border-radius:9px;color:${c};vertical-align:middle">${escHtml(m)}</span>`;
}
window.paradaMotivoTag=paradaMotivoTag;
function openParadaRuta(pidPre){
  if(!canAsignarPiloto()){toast('Sin permiso','Solo Logística puede agregar paradas',true);return;}
  openMod('➕ Agregar parada a la ruta',`
    <div class="row"><div style="flex:1"><label>Repartidor</label><select id="pr-piloto">${_optRepartidores(pidPre).replace('— Elegí repartidor —','— Sin asignar (se decide después) —')}</select></div></div>
    <div class="row"><div><label>Nombre <span style="color:var(--muted);font-weight:400">(escribí un cliente o proveedor, o un texto libre)</span></label><input id="pr-tit" autocomplete="off" placeholder="Ej. nombre del cliente o proveedor · Ir al banco · Cargar combustible"></div></div>
    <div class="row"><div><label>Motivo</label><select id="pr-motivo"><option value="">— Elegí el motivo —</option>${PARADA_MOTIVOS.map(m=>`<option value="${m}">${m}</option>`).join('')}</select></div></div>
    <div class="row" id="pr-np-wrap" style="display:none"><div><label><span id="pr-np-lbl">Documento</span> <span id="pr-np-sub" style="color:var(--muted);font-weight:400"></span></label><select id="pr-np"></select></div></div>
    <div class="row"><div><label>Dirección <span style="color:var(--muted);font-weight:400">(opcional — para ubicarla en el mapa y la ruta)</span></label><input id="pr-dir" placeholder="Dirección o nombre del lugar"></div></div>
    <div class="row"><div><label>Fecha</label><input id="pr-fecha" type="date" value="${fechaHoyGT()}" style="max-width:190px"></div><div><label>Hora límite <span style="color:var(--muted);font-weight:400">(opcional)</span></label><input id="pr-hora" type="time" style="max-width:160px"></div></div>
    <div class="row"><div><label>Nota <span style="color:var(--muted);font-weight:400">(opcional · sale en rojo)</span></label><input id="pr-nota" placeholder="Detalle"></div></div>
    <div class="note n-ok" style="margin-bottom:0"><svg viewBox="0 0 24 24"><path d="M12 16v-4M12 8h.01"/><circle cx="12" cy="12" r="10"/></svg><span>La parada entra a la ruta del repartidor. Si todavía no sabés quién va, dejala <b>sin asignar</b>: queda en «Sin asignar» de Despachos y la asignás después (Acciones ▾ → Asignar). Con dirección entra al mapa, la navegación y el orden por cercanía.</span></div>`,
    async ()=>{
      const pid=$('#pr-piloto').value?Number($('#pr-piloto').value):null;
      const tit=$('#pr-tit').value.trim();
      // Sin repartidor = queda en "Sin asignar" de Despachos (se asigna después)
      const motivo=$('#pr-motivo').value;
      if(!motivo){toast('Elegí el motivo de la parada','Recolecta, Entrega, Instalación u Otro',true);return;}
      if(!tit){toast('Ponele un nombre a la parada',null,true);return;}
      // Entrega con factura / nota de envío, o Instalación con nota de
      // préstamo: el DOCUMENTO mismo entra a la ruta del repartidor (va a
      // Despachos como cualquier entrega) y él lo firma al entregar. No se
      // crea una parada aparte para no duplicar la visita.
      const docId=(['Entrega','Instalación'].includes(motivo)&&$('#pr-np')&&$('#pr-np').value)?Number($('#pr-np').value):null;
      if(docId){
        const d=documentos.find(x=>x.id===docId);
        if(!d){toast('No encontré el documento',null,true);return;}
        d.paraDespacho=true;
        d.fechaEntrega=$('#pr-fecha').value||null;
        const _nt=($('#pr-nota').value||'').trim(); if(_nt)d.notaEntrega=_nt;
        if(pid==null){d.pilotoId=null;if(estadoEntrega(d)!=='entregado'){d.estadoEntrega='sin';d.ordenRuta=null;d.preparacion=null;}}
        else _asignarPilotoDoc(d,pid);
        if(typeof guardarDocumento==='function')await guardarDocumento(d);
        const pil=pid==null?'Sin asignar':(_nombreRepartidor(pid)||'');
        const ref=_prRefDoc(d), tipo=_prTipoDoc(d);
        logAudit(motivo==='Instalación'?'Instalación asignada':'Entrega asignada',ref+' · '+(d.clienteComercial||d.clienteNombre||'')+' · '+pil);
        closeMod();renderDespachos();
        toast('✓ '+tipo+' en la ruta',ref+' → '+pil+'. La firma al '+(motivo==='Instalación'?'instalar':'entregar')+'.');
        return;
      }
      const dir=$('#pr-dir').value.trim();
      // La parada nueva entra AL FINAL de la ruta actual del piloto.
      const _maxOrd=pid==null?0:Math.max(0,...docsDespachables().filter(d=>d.pilotoId===pid&&estadoEntrega(d)!=='entregado'&&_delDia(d)).map(d=>d.ordenRuta||0),..._paradasPiloto(pid).map(p=>p.ordenRuta||0));
      const nueva={pilotoId:pid,motivo,ordenRuta:_maxOrd?_maxOrd+1:null,titulo:tit,nota:$('#pr-nota').value.trim(),direccion:dir,horaLimite:$('#pr-hora').value||'',fecha:$('#pr-fecha').value||null,hecha:false,creadaPor:currentUser,_nuevo:true};
      // Si se eligió un cliente con pin en el mapa y no se cambió la dirección,
      // se usa su ubicación guardada (más exacta que buscar la dirección).
      const _sel=window._prSel;
      if(_sel&&_sel.lat!=null&&_sel.lng!=null&&dir===_sel.dir){nueva.lat=_sel.lat;nueva.lng=_sel.lng;}
      paradasRuta.push(nueva);
      if(typeof guardarParadaRuta==='function')await guardarParadaRuta(nueva);
      logAudit('Parada de ruta creada',motivo+' · '+tit+' · '+(pid==null?'sin asignar':(_nombreRepartidor(pid)||'')));
      closeMod();renderDespachos();
      toast('✓ Parada agregada',tit+(pid==null?' · en «Sin asignar», asignala cuando sepas quién va':'')+(nueva.lat!=null?' · ubicada en el mapa':' · sin ubicación (solo en la lista)'));
    });
  window._prSel=null;
  setTimeout(()=>{
    _wireParadaNombre();
    const mot=document.getElementById('pr-motivo');
    if(mot)mot.addEventListener('change',_prDocsAdjuntos);
  },0);
}
// ── Editar una parada pendiente (mismos campos que al agregarla) ──
// Si se cambia el repartidor, la parada pasa AL FINAL de la ruta del nuevo.
// Si se cambia la dirección, se vuelve a ubicar en el mapa. Sólo se cambia
// en pantalla cuando la base confirma que guardó.
function openEditarParada(id){
  if(!canAsignarPiloto()){toast('Sin permiso','Solo Logística puede editar paradas',true);return;}
  const p=(paradasRuta||[]).find(x=>x.id===id); if(!p)return;
  if(p.hecha){toast('Ya está completada','Las paradas hechas no se editan.',true);return;}
  const esc=v=>escHtml(v==null?'':String(v));
  const motivos=PARADA_MOTIVOS.includes(p.motivo)||!p.motivo?PARADA_MOTIVOS:PARADA_MOTIVOS.concat([p.motivo]);
  openMod('✎ Editar parada',`
    <div class="row"><div style="flex:1"><label>Repartidor</label><select id="pr-piloto">${_optRepartidores(p.pilotoId).replace('— Elegí repartidor —','— Sin asignar (se decide después) —')}</select></div></div>
    <div class="row"><div><label>Nombre <span style="color:var(--muted);font-weight:400">(cliente, proveedor o texto libre)</span></label><input id="pr-tit" autocomplete="off" value="${esc(p.titulo)}"></div></div>
    <div class="row"><div><label>Motivo</label><select id="pr-motivo"><option value="">— Elegí el motivo —</option>${motivos.map(m=>`<option value="${esc(m)}"${p.motivo===m?' selected':''}>${esc(m)}</option>`).join('')}</select></div></div>
    <div class="row"><div><label>Dirección <span style="color:var(--muted);font-weight:400">(opcional — para ubicarla en el mapa y la ruta)</span></label><input id="pr-dir" value="${esc(p.direccion)}" placeholder="Dirección o nombre del lugar"></div></div>
    <div class="row"><div><label>Fecha</label><input id="pr-fecha" type="date" value="${esc(_fechaProg(p)||fechaHoyGT())}" style="max-width:190px"></div><div><label>Hora límite <span style="color:var(--muted);font-weight:400">(opcional)</span></label><input id="pr-hora" type="time" style="max-width:160px" value="${esc(p.horaLimite)}"></div></div>
    <div class="row"><div><label>Nota <span style="color:var(--muted);font-weight:400">(opcional · sale en rojo)</span></label><input id="pr-nota" value="${esc(p.nota)}" placeholder="Detalle"></div></div>
    <div class="note n-ok" style="margin-bottom:0"><svg viewBox="0 0 24 24"><path d="M12 16v-4M12 8h.01"/><circle cx="12" cy="12" r="10"/></svg><span>Si cambiás el repartidor, la parada pasa al final de su ruta (o a «Sin asignar» si lo dejás vacío). Para cambiar el orden usá "↕ Ordenar ruta".</span></div>`,
    async ()=>{
      const pid=$('#pr-piloto').value?Number($('#pr-piloto').value):null;
      const tit=$('#pr-tit').value.trim(), motivo=$('#pr-motivo').value;
      if(!motivo){toast('Elegí el motivo de la parada',null,true);return;}
      if(!tit){toast('Ponele un nombre a la parada',null,true);return;}
      const dir=$('#pr-dir').value.trim();
      const antes={...p};
      const cambios=[];
      if(pid!==p.pilotoId)cambios.push('repartidor: '+(_nombreRepartidor(p.pilotoId)||'—')+' → '+(_nombreRepartidor(pid)||'—'));
      if(tit!==p.titulo)cambios.push('nombre: '+p.titulo+' → '+tit);
      if(motivo!==(p.motivo||''))cambios.push('motivo: '+(p.motivo||'—')+' → '+motivo);
      if(dir!==(p.direccion||''))cambios.push('dirección');
      const hora=$('#pr-hora').value||'', nota=$('#pr-nota').value.trim();
      if(hora!==(p.horaLimite||''))cambios.push('hora límite');
      if(nota!==(p.nota||''))cambios.push('nota');
      const fecha=$('#pr-fecha').value||null;
      if((fecha||'')!==(_fechaProg(p)||''))cambios.push('fecha: '+(_fmtFechaProg(fecha)||'sin fecha'));
      if(!cambios.length){closeMod();return;}
      // Otro repartidor → al final de SU ruta
      if(pid!==p.pilotoId){
        const _max=pid==null?0:Math.max(0,...docsDespachables().filter(d=>d.pilotoId===pid&&estadoEntrega(d)!=='entregado'&&_delDia(d)).map(d=>d.ordenRuta||0),..._paradasPiloto(pid).filter(x=>x.id!==p.id).map(x=>x.ordenRuta||0));
        p.ordenRuta=_max?_max+1:null; p.eta=null;
      }
      // Dirección nueva → volver a ubicar (cliente elegido con pin, o buscarla)
      if(dir!==(p.direccion||'')){
        p.lat=null;p.lng=null;p.eta=null;
        const _sel=window._prSel;
        if(_sel&&_sel.lat!=null&&_sel.lng!=null&&dir===_sel.dir){p.lat=_sel.lat;p.lng=_sel.lng;}
      }
      Object.assign(p,{pilotoId:pid,titulo:tit,motivo,direccion:dir,horaLimite:hora,nota,fecha});
      const ok=(typeof guardarParadaRuta==='function')?await guardarParadaRuta(p):true;
      if(ok===false){
        Object.keys(p).forEach(k=>{if(!(k in antes))delete p[k];}); Object.assign(p,antes); // deshacer en pantalla
        toast('No se pudo guardar la parada','La base no lo permitió o se cortó la conexión. No se cambió nada.',true);
        return;
      }
      logAudit('Parada de ruta editada',tit+' · '+cambios.join(' · '));
      closeMod();renderDespachos();
      if(typeof renderMisEntregas==='function'){try{renderMisEntregas();}catch(e){}}
      toast('✓ Parada actualizada',tit);
    });
  window._prSel=null;
  setTimeout(()=>{_wireParadaNombre();},0);
}
window.openEditarParada=openEditarParada;
// Documento que se puede adjuntar a la parada según el motivo:
//  · Entrega     → facturas (certificadas) y notas de envío pendientes, sin
//                  entregar y de los últimos 60 días.
//  · Instalación → notas de préstamo vigentes sin entregar.
// Si ya se eligió un cliente, solo los de él.
const _prRefDoc=d=>(d.serie&&d.numeroDte)?(d.serie+'-'+d.numeroDte):refPed(d);
const _prTipoDoc=d=>({cambiaria:'Factura',envio:'Nota de envío',prestamo:'Nota de préstamo'}[d.tipoDoc]||'Documento');
function _prDocsAdjuntos(){
  const wrap=document.getElementById('pr-np-wrap'), sel=document.getElementById('pr-np');
  const mot=document.getElementById('pr-motivo'); if(!wrap||!sel||!mot)return;
  const m=mot.value;
  if(m!=='Instalación'&&m!=='Entrega'){wrap.style.display='none';sel.value='';return;}
  const cliId=window._prSel&&window._prSel.cliId;
  const hace60=Date.now()-60*86400000;
  const vale=d=>!d.anulado&&d.estado!=='anulada'&&estadoEntrega(d)!=='entregado'&&(!cliId||d.clienteId===cliId)&&(
    m==='Instalación' ? (d.tipoDoc==='prestamo'&&d.estado==='pendiente')
    : ((d.tipoDoc==='envio'&&d.estado==='pendiente')||(d.tipoDoc==='cambiaria'&&['certificada','facturado'].includes(d.estado)&&new Date(d.creada).getTime()>=hace60)));
  const docs=documentos.filter(vale).sort((a,b)=>String(b.creada).localeCompare(String(a.creada)));
  const nom=m==='Instalación'?'notas de préstamo pendientes':'facturas ni notas de envío pendientes de entregar';
  document.getElementById('pr-np-lbl').textContent=m==='Instalación'?'Nota de préstamo':'Factura o nota de envío';
  document.getElementById('pr-np-sub').textContent='(opcional — se manda a Despachos y el repartidor la firma al '+(m==='Instalación'?'instalar':'entregar')+')';
  const prev=sel.value;
  sel.innerHTML=`<option value="">${docs.length?'— Sin documento (solo la parada) —':(cliId?'Este cliente no tiene '+nom:'No hay '+nom)}</option>`+
    docs.map(d=>`<option value="${d.id}">${escHtml(_prTipoDoc(d)+' '+_prRefDoc(d)+' · '+(d.clienteComercial||d.clienteNombre||'')+' · '+fdate(d.creada)+(d.tipoDoc!=='prestamo'?' · '+money(d.totales.total):'')+(d.pilotoId!=null?' · ya asignada a '+(_nombreRepartidor(d.pilotoId)||'otro'):''))}</option>`).join('');
  if(prev&&docs.some(d=>String(d.id)===prev))sel.value=prev;
  else if(m==='Instalación'&&cliId&&docs.length===1)sel.value=String(docs[0].id);
  wrap.style.display='';
}
window._prDocsAdjuntos=_prDocsAdjuntos;
window.openParadaRuta=openParadaRuta;
// Buscador del campo "Nombre" de la parada: sugiere clientes y proveedores
// (de las dos empresas: despachos es compartido). Al elegir un cliente llena
// la dirección de entrega (y usa su pin del mapa si lo tiene). Los
// proveedores no tienen dirección guardada: solo se llena el nombre.
// Se puede seguir escribiendo texto libre (ej. "Ir al banco").
function _wireParadaNombre(){
  if(typeof crearAutocomplete!=='function'||!document.getElementById('pr-tit'))return;
  const _norm=t=>String(t||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const _emp=c=>(typeof haymultiempresa==='function'&&haymultiempresa()&&typeof nombreEmpresa==='function')?' · '+nombreEmpresa(c||'SEFE'):'';
  crearAutocomplete('pr-tit',
    (q)=>{
      const ql=_norm(q); if(!ql)return [];
      const cli=(clientes||[]).filter(c=>c.activo!==false&&(_norm(c.nombre).includes(ql)||_norm(c.razonSocial).includes(ql)||_norm(c.nit).includes(ql)))
        .map(c=>{const dir=c.direccionEntrega||c.direccion||'';return {texto:c.nombre,sub:'Cliente'+_emp(c.empresa)+(dir?' · '+dir:''),valor:{tipo:'cli',id:c.id}};});
      const prov=(proveedores||[]).filter(p=>_norm(p.nombre).includes(ql)||_norm(p.razonSocial).includes(ql)||_norm(p.nit).includes(ql))
        .map(p=>({texto:p.nombre,sub:'Proveedor'+_emp(p.empresa),valor:{tipo:'prov',id:p.id}}));
      // Primero los que EMPIEZAN con lo escrito, luego el resto.
      const emp=x=>_norm(x.texto).startsWith(ql)?0:1;
      return cli.concat(prov).sort((a,b)=>emp(a)-emp(b));
    },
    (item)=>{
      if(!item||!item.valor){window._prSel=null;_prDocsAdjuntos();return;}
      const v=item.valor, dirEl=document.getElementById('pr-dir');
      const mot=document.getElementById('pr-motivo');
      if(mot&&!mot.value)mot.value=(v.tipo==='prov')?'Recolecta':'Entrega';
      if(v.tipo==='cli'){
        const c=clientes.find(x=>x.id===v.id); if(!c)return;
        const dir=c.direccionEntrega||c.direccion||'';
        if(dirEl&&dir)dirEl.value=dir;
        window._prSel={cliId:c.id,dir:dirEl?dirEl.value.trim():dir,lat:c.lat!=null?Number(c.lat):null,lng:c.lng!=null?Number(c.lng):null};
        _prDocsAdjuntos();
        const hl=document.getElementById('pr-hora');
        if(hl&&!hl.value&&/^\d{1,2}:\d{2}$/.test(c.horaLimiteEntrega||''))hl.value=c.horaLimiteEntrega.padStart(5,'0');
      }else{
        window._prSel=null;
        _prDocsAdjuntos();
        if(dirEl)dirEl.focus();
      }
    });
}
window._wireParadaNombre=_wireParadaNombre;
// El piloto (o admin) marca una parada como hecha.
// ---- Completar una parada CON evidencia ----
// Pide resultado/comentario, quién atendió, firma (obligatoria en Recolecta,
// Entrega e Instalación) y foto opcional. Firma y foto van a la tabla aparte
// paradas_evidencia; el texto queda en p.hechaInfo.
function _paradaPideFirma(p){ return ['Recolecta','Entrega','Instalación'].includes(p&&p.motivo); }
const _PARADA_RES_PH={'Recolecta':'Ej. se recogieron 3 cajas de toalla y 1 galón','Entrega':'Ej. se entregaron 2 cajas de muestra','Instalación':'Ej. se instalaron 2 dispensadores en baños','Otro':'Ej. depósito hecho, boleta #12345'};
function _refrescarParadas(){
  if(document.getElementById('v-misentregas')?.classList.contains('active'))renderMisEntregas();
  if(document.getElementById('v-despachos')?.classList.contains('active'))renderDespachos();
}
function paradaHecha(id){
  const p=paradasRuta.find(x=>x.id===id); if(!p)return;
  const firmaObl=_paradaPideFirma(p);
  _firmaVacia=true; _fotoEntrega=null;
  openMod('Completar parada · '+escHtml(p.titulo||''),`
    <p style="font-size:12.5px;color:var(--muted);margin-bottom:10px">${paradaMotivoTag(p)} ${escHtml(p.direccion||'')}</p>
    <label>¿Qué se hizo? <span style="color:var(--danger)">*</span></label>
    <textarea id="ph-res" rows="2" placeholder="${escHtml(_PARADA_RES_PH[p.motivo]||_PARADA_RES_PH.Otro)}"></textarea>
    <div class="row" style="margin-top:10px"><div><label>¿Quién atendió? ${firmaObl?'<span style="color:var(--danger)">*</span>':'<span style="font-weight:400;color:var(--muted-2)">(opcional)</span>'}</label><input id="ph-atendio" placeholder="Nombre de quien atendió / firma"></div></div>
    <label>Firma ${firmaObl?'<span style="color:var(--danger)">*</span>':'<span style="font-weight:400;color:var(--muted-2)">(opcional)</span>'}</label>
    <div class="firma-wrap"><canvas id="firma-canvas" class="firma-canvas"></canvas>
      <div class="firma-foot"><span>Firmá con el dedo o el mouse</span><button class="btn btn-ghost btn-sm" type="button" onclick="limpiarFirma()">Borrar</button></div></div>
    <label style="margin-top:10px">Foto <span style="font-weight:400;color:var(--muted-2)">(opcional: lo recogido, lo instalado, la boleta… se guarda 30 días)</span></label>
    <input type="file" id="ent-foto-file" accept="image/*" style="display:none" onchange="cargarFotoEntrega(this)">
    <div id="ent-foto-zone" style="margin-bottom:6px"><button type="button" class="btn btn-ghost btn-sm" onclick="_fotoElegir('ent-foto-file',true)">📷 Tomar foto</button> <button type="button" class="btn btn-ghost btn-sm" onclick="_fotoElegir('ent-foto-file',false)">🖼 Elegir de galería</button></div>
    <div class="note n-danger" id="ph-err" style="display:none;margin:10px 0 0"><span></span></div>`,
    ()=>confirmarParadaHecha(id));
  const sv=document.getElementById('m-save'); if(sv)sv.textContent='✓ Completar';
  setTimeout(()=>{ if(typeof initFirma==='function')initFirma(); },50);
}
window.paradaHecha=paradaHecha;
async function confirmarParadaHecha(id){
  const p=paradasRuta.find(x=>x.id===id); if(!p)return;
  const err=document.getElementById('ph-err'), et=err&&err.querySelector('span');
  const fallo=t=>{if(err){err.style.display='flex';et.textContent=t;}};
  const res=(document.getElementById('ph-res')?.value||'').trim();
  const atendio=(document.getElementById('ph-atendio')?.value||'').trim();
  const firmaObl=_paradaPideFirma(p);
  if(!res)return fallo('Contá qué se hizo en la parada');
  if(firmaObl&&!atendio)return fallo('Indicá quién atendió');
  if(firmaObl&&(_firmaVacia||!_firmaCanvas))return fallo('Falta la firma de quien atendió');
  const fecha=new Date().toISOString();
  const firma=(!_firmaVacia&&_firmaCanvas)?_firmaCanvas.toDataURL('image/png'):null;
  const prev=p.hechaInfo||{};
  const info={fecha,piloto:currentUser,resultado:res,atendio,conFirma:!!firma,conFoto:!!_fotoEntrega};
  if(Array.isArray(prev.intentos)&&prev.intentos.length)info.intentos=prev.intentos;
  if(firma||_fotoEntrega){
    const ok=(typeof guardarEvidenciaParada==='function')?await guardarEvidenciaParada(p.id,{firma,foto:_fotoEntrega,atendio,registradoPor:currentUser,registradoEl:fecha}):false;
    if(ok){info.evidencia=true;p._evid={firma,foto:_fotoEntrega,atendio};}
    else{ if(firma)info.firma=firma; if(_fotoEntrega)toast('⚠ La foto no se guardó','La parada y la firma sí quedaron registradas.',true); }
  }
  p.hecha=true; p.hechaFecha=fecha; p.hechaInfo=info;
  if(typeof guardarParadaRuta==='function')guardarParadaRuta(p);
  logAudit('Parada completada',(p.motivo?p.motivo+' · ':'')+p.titulo+' · '+res+(atendio?' · atendió '+atendio:''));
  closeMod(); _refrescarParadas();
  toast('✓ Parada completada',p.titulo);
}
window.confirmarParadaHecha=confirmarParadaHecha;
// ---- No se pudo hacer la parada ----
const MOTIVOS_NO_PARADA=['Cerrado','No estaba la persona','No tenían lo que había que recoger','Dirección incorrecta / no se encontró','Otro'];
let _noParMotivo='';
function paradaNoHecha(id){
  const p=paradasRuta.find(x=>x.id===id); if(!p)return;
  _noParMotivo='';
  openMod('No se pudo hacer · '+escHtml(p.titulo||''),`
    <label>¿Qué pasó? <span style="color:var(--danger)">*</span></label>
    <div id="np-motivos" style="display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 12px">${MOTIVOS_NO_PARADA.map(m=>`<button type="button" class="btn btn-ghost btn-sm np-mot" data-m="${escHtml(m)}" onclick="_npMotivo(this)">${escHtml(m)}</button>`).join('')}</div>
    <label>Comentario <span id="np-req" style="font-weight:400;color:var(--muted-2)">(opcional)</span></label>
    <textarea id="np-com" rows="2" placeholder="Ej. regresar mañana en la mañana"></textarea>
    <div class="note" style="margin:10px 0 0"><span>La parada sigue en tu ruta y en la oficina la ven marcada en rojo.</span></div>
    <div class="note n-danger" id="np-err" style="display:none;margin:10px 0 0"><span></span></div>`,
    ()=>{
      const err=document.getElementById('np-err'), et=err&&err.querySelector('span');
      const com=(document.getElementById('np-com')?.value||'').trim();
      if(!_noParMotivo){err.style.display='flex';et.textContent='Elegí qué pasó';return;}
      if(_noParMotivo==='Otro'&&!com){err.style.display='flex';et.textContent='Contá qué pasó en el comentario';return;}
      const intento={fecha:new Date().toISOString(),piloto:currentUser,motivo:_noParMotivo,comentario:com};
      const prev=(p.hechaInfo&&Array.isArray(p.hechaInfo.intentos))?p.hechaInfo.intentos:[];
      p.hechaInfo={intentos:prev.concat([intento]),noHecha:intento};
      if(typeof guardarParadaRuta==='function')guardarParadaRuta(p);
      logAudit('Parada no hecha',(p.motivo?p.motivo+' · ':'')+p.titulo+' · '+_noParMotivo+(com?' · '+com:''));
      closeMod(); _refrescarParadas();
      toast('Registrado: no se pudo hacer',_noParMotivo);
    });
  const sv=document.getElementById('m-save'); if(sv)sv.textContent='Registrar';
}
window.paradaNoHecha=paradaNoHecha;
function _npMotivo(btn){
  _noParMotivo=btn.dataset.m;
  document.querySelectorAll('#np-motivos .np-mot').forEach(b=>{const on=b===btn;b.style.background=on?'var(--danger,#c0392b)':'';b.style.color=on?'#fff':'';b.style.borderColor=on?'var(--danger,#c0392b)':'';});
  const r=document.getElementById('np-req'); if(r){r.textContent=_noParMotivo==='Otro'?'*':'(opcional)';r.style.color=_noParMotivo==='Otro'?'var(--danger)':'var(--muted-2)';}
  const e=document.getElementById('np-err'); if(e)e.style.display='none';
}
window._npMotivo=_npMotivo;
// Aviso rojo si el último intento de la parada no se pudo hacer.
function paradaNoHechaTxt(p){
  const n=p&&!p.hecha&&p.hechaInfo&&p.hechaInfo.noHecha; if(!n)return '';
  return `<div style="margin-top:3px;font-size:11.5px;font-weight:600;color:var(--danger)">✕ No se pudo hacer: ${escHtml(n.motivo||'')}${n.comentario?' — '+escHtml(n.comentario):''}<span style="font-weight:400;color:var(--muted)"> · ${escHtml(fdatehora(n.fecha))}${n.piloto?' · '+escHtml(n.piloto):''}</span></div>`;
}
window.paradaNoHechaTxt=paradaNoHechaTxt;
// ---- Paradas hechas (con su evidencia), para logística ----
function verParadasHechas(){
  const fP=($('#desp-piloto')||{}).value||'';
  const hace=Date.now()-7*86400000;
  const lista=(paradasRuta||[]).filter(p=>p.hecha&&new Date(p.hechaFecha||0).getTime()>=hace&&(!fP||String(p.pilotoId)===fP))
    .sort((a,b)=>String(b.hechaFecha).localeCompare(String(a.hechaFecha)));
  const nomP=pid=>{const x=pilotos.find(q=>q.id===pid);return (x&&x.nombre)||_nombreRepartidor(pid)||'—';};
  openMod('✓ Paradas hechas (últimos 7 días)',lista.length?lista.map(p=>{const i=p.hechaInfo||{};return `<div style="padding:10px 0;border-bottom:1px solid var(--line)">
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><b>${escHtml(p.titulo)}</b>${paradaMotivoTag(p)}</div>
      <div style="font-size:12px;color:var(--muted)">${escHtml(fdatehora(p.hechaFecha))} · ${escHtml(nomP(p.pilotoId))}${i.atendio?' · atendió <b style="color:var(--ink)">'+escHtml(i.atendio)+'</b>':''}</div>
      ${i.resultado?`<div style="font-size:13px;margin-top:2px">${escHtml(i.resultado)}</div>`:'<div style="font-size:12px;color:var(--muted-2)">(sin evidencia: se cerró antes de que se pidiera)</div>'}
      ${(i.conFirma||i.conFoto||i.firma)?`<div id="ph-ev-${p.id}" style="margin-top:6px"><button class="btn btn-ghost btn-sm" onclick="_verEvidParada(${p.id})">Ver ${i.conFirma||i.firma?'firma':''}${(i.conFirma||i.firma)&&i.conFoto?' y ':''}${i.conFoto?'foto':''}</button></div>`:''}
    </div>`;}).join(''):'<div class="empty">No hay paradas hechas en los últimos 7 días.</div>',()=>closeMod());
  const sv=document.getElementById('m-save'); if(sv)sv.textContent='Cerrar';
}
window.verParadasHechas=verParadasHechas;
async function _verEvidParada(id){
  const p=paradasRuta.find(x=>x.id===id); const box=document.getElementById('ph-ev-'+id); if(!p||!box)return;
  box.innerHTML='<span style="font-size:12px;color:var(--muted)">Cargando…</span>';
  const ev=(typeof traerEvidenciaParada==='function'?await traerEvidenciaParada(p):null)||{};
  const firma=ev.firma||(p.hechaInfo&&p.hechaInfo.firma)||'';
  box.innerHTML=(firma?`<img src="${firma}" style="max-width:170px;max-height:70px;border-bottom:1.5px solid var(--ink);margin-right:12px">`:'')+
    (ev.foto?`<img src="${ev.foto}" style="max-width:220px;max-height:160px;border-radius:6px;border:1px solid var(--line)">`:((p.hechaInfo&&p.hechaInfo.conFoto)?'<span style="font-size:11px;color:var(--muted-2)">📷 Tuvo foto, pero ya se borró (se guardan 30 días).</span>':''))||'<span style="font-size:12px;color:var(--muted-2)">Sin firma ni foto.</span>';
}
window._verEvidParada=_verEvidParada;
// Borrar una parada (admin/logística).
function borrarParadaUI(id){
  const p=paradasRuta.find(x=>x.id===id); if(!p)return;
  if(!canAsignarPiloto()){toast('Sin permiso',null,true);return;}
  confirmar('Borrar parada','Se elimina la parada «'+p.titulo+'» de la ruta.','Borrar',async()=>{
    // Primero se borra en la base y se ESPERA la respuesta: sólo si de verdad
    // se borró se quita de la pantalla (antes se quitaba igual y "volvía").
    const ok=(typeof borrarParadaRuta==='function')?await borrarParadaRuta(id):true;
    if(!ok){toast('No se pudo borrar la parada','La base no lo permitió (tu usuario no tiene permiso para borrar paradas) o se cortó la conexión. La parada sigue en la ruta.',true);return;}
    paradasRuta=paradasRuta.filter(x=>x.id!==id);
    logAudit('Parada de ruta borrada',p.titulo);
    renderDespachos();
    if(typeof renderMisEntregas==='function'){try{renderMisEntregas();}catch(e){}}
    toast('Parada borrada',p.titulo);
  });
}
window.borrarParadaUI=borrarParadaUI;
// Cambia el piloto de una entrega. Si pasa a OTRO piloto (ej. no se pudo
// entregar y mañana la lleva otro), se "desprepara": vuelve a Asignado y se
// borra el avance de preparación, para que el nuevo piloto la prepare y la
// cargue él (su propio checklist y su "voy en ruta"). Se conserva el
// historial de intentos fallidos. Devuelve true si la desprepare.
function _asignarPilotoDoc(d,pid){
  const antes=d.pilotoId;
  d.pilotoId=pid;
  if(pid==null)return false;
  const est=estadoEntrega(d);
  if(est==='sin'){d.estadoEntrega='asignado';return false;}
  const cambio=antes!=null&&String(antes)!==String(pid);
  if(cambio&&est!=='entregado'&&(est==='preparado'||est==='ruta'||d.preparacion)){
    d.estadoEntrega='asignado'; d.preparacion=null; d.etaEntrega=null;
    const ref=d.serie?d.serie+'-'+d.numeroDte:(typeof refPed==='function'?refPed(d):'PED-'+padn(d.numero));
    const de=_nombreRepartidor(antes)||'otro piloto', a=_nombreRepartidor(pid)||'';
    if(typeof logAudit==='function')logAudit('Entrega despreparada por cambio de piloto',ref+' · '+(d.clienteComercial||d.clienteNombre||'')+' · de '+de+' a '+a+' · estaba '+est);
    return true;
  }
  return false;
}
window._asignarPilotoDoc=_asignarPilotoDoc;
function asignarMasivo(){
  if(!canAsignarPiloto()){toast('Sin permiso','Solo Logística puede asignar entregas',true);return;}
  const docs=[..._despSel].map(id=>documentos.find(d=>d.id===id)).filter(Boolean);
  if(!docs.length){toast('Nada seleccionado','Marcá una o más entregas en la lista',false);return;}
  const hayBodega=(typeof SEFE_BODEGA!=='undefined'&&SEFE_BODEGA&&SEFE_BODEGA.lat!=null);
  openMod('Asignar '+docs.length+' entrega'+(docs.length!==1?'s':''),`
    <div class="row"><div style="flex:1"><label>Repartidor</label><select id="am-piloto">${_optRepartidores('')}</select></div><div><label>Fecha de entrega</label><input id="am-fecha" type="date" value="${fechaHoyGT()}"></div></div>
    <label style="display:flex;gap:8px;align-items:center;font-size:12.5px;margin-top:10px;cursor:pointer${hayBodega?'':';opacity:.5'}"><input type="checkbox" id="am-cercania" ${hayBodega?'checked':'disabled'} style="width:auto"> 🧭 Optimizar con tiempos reales de Google y horas límite</label>
    <div class="note n-ok" style="margin-top:10px;margin-bottom:0"><svg viewBox="0 0 24 24"><path d="M12 16v-4M12 8h.01"/><circle cx="12" cy="12" r="10"/></svg><span>Se asignan las ${docs.length} entregas a ese piloto. Al optimizar, el sistema arma <b>toda su ruta</b> con los tiempos reales de Google, calcula la <b>hora de llegada</b> a cada parada y respeta las <b>horas límite</b>. Igual podés reordenar a mano.</span></div>`,
    ()=>{
      const pid=$('#am-piloto').value?Number($('#am-piloto').value):null;
      if(!pid){toast('Seleccioná un piloto',null,true);return;}
      const porCercania=hayBodega&&$('#am-cercania').checked;
      const pil=pilotos.find(p=>p.id===pid);
      const _fAm=$('#am-fecha').value||null;
      let _desp=0;
      docs.forEach(d=>{if(_asignarPilotoDoc(d,pid))_desp++;d.fechaEntrega=_fAm;if(typeof guardarDocumento==='function')guardarDocumento(d);});
      if(_desp)setTimeout(()=>toast('↩ '+_desp+' vuelve'+(_desp!==1?'n':'')+' a preparar',(pil?.nombre||'El piloto')+' las tiene que preparar y cargar de nuevo'),1200);
      logAudit('Entregas asignadas (masivo)',docs.length+' entregas · Piloto: '+(pil?.nombre||'—')+(porCercania?' · por cercanía':''));
      _despSel.clear();closeMod();renderDespachos();
      toast('✓ '+docs.length+' entregas asignadas',(pil?.nombre||'')+(porCercania?' · ordenando ruta…':''));
      if(porCercania){
        // Reordena TODA la ruta pendiente de ese piloto (async: Google + respaldo).
        // Si se asignaron para un día futuro (ej. mañana), se ordena la ruta de ESE día.
        const _futuro=_fAm&&_fAm>fechaHoyGT();
        const rutaPiloto=docsDespachables().filter(d=>d.pilotoId===pid&&estadoEntrega(d)!=='entregado'&&(_futuro?_fechaProg(d)===_fAm:_delDia(d)));
        const _parsRuta=_futuro?(typeof paradasRuta!=='undefined'?paradasRuta:[]).filter(p=>String(p.pilotoId||'')===String(pid)&&!p.hecha&&_fechaProg(p)===_fAm):_paradasPiloto(pid);
        _ordenarPorCercania(rutaPiloto,_parsRuta).then(({n,motor,tarde})=>{
          if(n){
            renderDespachos();
            if(typeof logAudit==='function')logAudit('Ruta optimizada','Motor: '+_motorLbl(motor)+' · '+n+' paradas'+(tarde?' · '+tarde+' fuera de hora':''));
            toast('🧭 Ruta optimizada','Motor: '+_motorLbl(motor)+' · '+n+' paradas con hora de llegada.'+(tarde?' ⚠ '+tarde+' fuera de hora.':''));
          }
        });
      }
    });
}
window.asignarMasivo=asignarMasivo;

// ---- Armar rutas por ZONA (agrupar entregas por cercanía, parejo) ----
// Agrupa las entregas en K rutas por zona, balanceando la cantidad para que
// ninguna quede sobrecargada. NO usa Google: trabaja con las coordenadas ya
// guardadas de cada cliente. Devuelve {grupos:[{docs}], sinUbic:[docs]}.
function _agruparPorZona(docs,k){
  const conUbic=[],sinUbic=[];
  (docs||[]).forEach(d=>{
    const c=clientes.find(x=>x.id===d.clienteId);
    if(c&&c.lat!=null&&c.lng!=null)conUbic.push({d,lat:Number(c.lat),lng:Number(c.lng)});
    else sinUbic.push(d);
  });
  const n=conUbic.length;
  k=Math.max(1,Math.min(k,n||1));
  if(!n)return {grupos:[],sinUbic};
  if(k===1)return {grupos:[{docs:conUbic.map(p=>p.d)}],sinUbic};
  // Centroides iniciales bien repartidos (el punto más lejano a los ya elegidos).
  const cent=[{lat:conUbic[0].lat,lng:conUbic[0].lng}];
  while(cent.length<k){
    let best=conUbic[0],bd=-1;
    conUbic.forEach(p=>{let dm=Infinity;cent.forEach(c=>{const d=_distKm(p,c);if(d<dm)dm=d;});if(dm>bd){bd=dm;best=p;}});
    cent.push({lat:best.lat,lng:best.lng});
  }
  // Geografía PURA (k-means de Lloyd): cada entrega va al centroide más cercano,
  // se recalculan los centroides y se repite hasta que se estabiliza. Los grupos
  // pueden quedar disparejos (una zona con muchas, otra con pocas) pero cada uno
  // es geográficamente coherente. NO se fuerza que queden parejos.
  let asign=new Array(n).fill(0);
  for(let it=0;it<15;it++){
    const na=conUbic.map(p=>{
      let bi=0,bd=Infinity;
      cent.forEach((c,ci)=>{const d=_distKm(p,c);if(d<bd){bd=d;bi=ci;}});
      return bi;
    });
    const sum=Array.from({length:k},()=>({lat:0,lng:0,c:0}));
    conUbic.forEach((p,i)=>{const g=na[i];sum[g].lat+=p.lat;sum[g].lng+=p.lng;sum[g].c++;});
    let movio=false;
    sum.forEach((s,ci)=>{if(s.c){const nl=s.lat/s.c,ng=s.lng/s.c;if(nl!==cent[ci].lat||ng!==cent[ci].lng)movio=true;cent[ci]={lat:nl,lng:ng};}});
    asign=na;
    if(!movio&&it>0)break;
  }
  const grupos=Array.from({length:k},()=>({docs:[]}));
  conUbic.forEach((p,i)=>grupos[asign[i]].docs.push(p.d));
  return {grupos:grupos.filter(g=>g.docs.length).sort((a,b)=>b.docs.length-a.docs.length),sinUbic};
}
let _gruposZona=[];
function openAgruparRutas(){
  if(!canAsignarPiloto()){toast('Sin permiso','Solo Logística puede asignar entregas',true);return;}
  const docsSin=docsDespachables().filter(d=>estadoEntrega(d)==='sin');
  if(!docsSin.length){toast('Nada por asignar','No hay entregas sin asignar.',false);return;}
  const defK=Math.max(1,Math.min(pilotos.length||1,docsSin.length));
  openMod('🗺️ Armar rutas por zona',`
    <div class="note n-ok" style="margin-bottom:12px"><svg viewBox="0 0 24 24"><path d="M12 16v-4M12 8h.01"/><circle cx="12" cy="12" r="10"/></svg><span>El sistema agrupa las <b>${docsSin.length}</b> entregas sin asignar por <b>zonas cercanas</b> (los que están más juntos van en la misma ruta). Los grupos pueden quedar disparejos. Vos elegís qué piloto lleva cada grupo. No consume Google.</span></div>
    <div class="row" style="align-items:flex-end;gap:10px"><div style="max-width:150px"><label>¿En cuántas rutas?</label><input id="agr-n" type="number" min="1" max="${docsSin.length}" value="${defK}" onchange="_agruparPreview()"></div><button class="btn btn-ghost btn-sm" onclick="_agruparPreview()">🔄 Reagrupar</button></div>
    <div id="agr-res" style="margin-top:12px"></div>`,
    ()=>{closeMod();renderDespachos();});
  const sv=$('#m-save');if(sv)sv.textContent='Listo';
  _agruparPreview();
}
window.openAgruparRutas=openAgruparRutas;
function _agruparPreview(){
  const inp=$('#agr-n');let k=parseInt(inp&&inp.value,10);if(!(k>=1))k=1;
  const docsSin=docsDespachables().filter(d=>estadoEntrega(d)==='sin');
  const {grupos,sinUbic}=_agruparPorZona(docsSin,k);
  _gruposZona=grupos;
  const cont=$('#agr-res');if(!cont)return;
  if(!grupos.length&&!sinUbic.length){cont.innerHTML='<div class="empty">No quedan entregas sin asignar.</div>';return;}
  const pilOpts=_optRepartidores('').replace(/^<option value="">[^<]*<\/option>/,'');
  const nombres=g=>{
    const ns=g.docs.map(d=>escHtml(d.clienteComercial||d.clienteNombre));
    return ns.slice(0,6).join(' · ')+(ns.length>6?` <span style="color:var(--muted-2)">y ${ns.length-6} más</span>`:'');
  };
  let html=grupos.map((g,idx)=>`
    <div class="panel" id="agr-g${idx}" style="margin:0 0 10px;padding:12px 14px">
      <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
        <b style="font-size:13.5px">Grupo ${idx+1}</b>
        <span class="badge b-info">${g.docs.length} entrega${g.docs.length!==1?'s':''}</span>
        <div style="margin-left:auto;display:flex;gap:6px;align-items:center">
          <select id="agr-pil${idx}" style="max-width:160px"><option value="">— Piloto —</option>${pilOpts}</select>
          <button class="btn btn-primary btn-sm" onclick="asignarGrupoZona(${idx})">Asignar grupo</button>
        </div>
      </div>
      <div style="font-size:12px;color:var(--muted);margin-top:7px">${nombres(g)}</div>
    </div>`).join('');
  if(sinUbic.length)html+=`<div class="note n-warn" style="margin-top:4px;margin-bottom:0"><svg viewBox="0 0 24 24"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4M12 17h.01"/></svg><span><b>${sinUbic.length}</b> entrega${sinUbic.length!==1?'s':''} sin ubicación — no entran al agrupado, asignalas a mano desde la lista (${sinUbic.slice(0,5).map(d=>escHtml(d.clienteComercial||d.clienteNombre)).join(', ')}${sinUbic.length>5?'…':''}).</span></div>`;
  cont.innerHTML=html;
}
window._agruparPreview=_agruparPreview;
function asignarGrupoZona(idx){
  const g=_gruposZona[idx];if(!g)return;
  const sel=$('#agr-pil'+idx);const pid=sel&&sel.value?Number(sel.value):null;
  if(!pid){toast('Elegí un piloto','Seleccioná a quién le toca este grupo.',false);return;}
  const pil=pilotos.find(p=>p.id===pid);
  g.docs.forEach(d=>{_asignarPilotoDoc(d,pid);if(typeof guardarDocumento==='function')guardarDocumento(d);});
  // Ordena por cercanía toda la ruta pendiente de ese piloto (incluye sus paradas).
  const rutaPil=docsDespachables().filter(d=>d.pilotoId===pid&&estadoEntrega(d)!=='entregado'&&_delDia(d));
  _ordenarCercaniaPura(rutaPil,_paradasPiloto(pid));
  logAudit('Grupo de ruta asignado',g.docs.length+' entregas · Piloto: '+(pil?.nombre||'—'));
  const card=$('#agr-g'+idx);
  if(card){card.style.opacity='.55';const s=card.querySelector('select');if(s)s.disabled=true;const b=card.querySelector('button');if(b){b.textContent='✓ Asignado';b.disabled=true;b.classList.remove('btn-primary');b.classList.add('btn-ghost');}}
  toast('✓ Grupo asignado',g.docs.length+' entregas a '+(pil?.nombre||''));
  renderDespachos();
}
window.asignarGrupoZona=asignarGrupoZona;

// Menú "Acciones ▾" de una fila de Despachos (un solo botón por fila, como
// en Documentos). id propio por fila para no chocar con otros menús.
function _menuAccDesp(id,items){
  if(!items.length)return '';
  return `<div class="acts"><button class="acts-btn" onclick="toggleDrop('${id}',event)">Acciones<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M6 9l6 6 6-6"/></svg></button><div class="acts-drop" id="${id}">${items.join('')}</div></div>`;
}
// ── Filtro por fecha de Despachos ──
// "Ruta de hoy": sin fecha, programadas para hoy o atrasadas (lo que va hoy).
// "Atrasadas": tocaban un día que ya pasó. "Mañana" / "Elegir un día": por la
// fecha programada (o, sin programar, el día en que se generó). Al elegir un
// día también salen las ENTREGADAS ese día (por su fecha de entrega).
function _despFechaCambio(){
  const v=($('#desp-fecha')||{}).value, inp=$('#desp-fecha-dia');
  if(inp){ inp.style.display=v==='dia'?'':'none'; if(v==='dia'&&!inp.value)inp.value=fechaHoyGT(); }
  renderDespachos();
}
window._despFechaCambio=_despFechaCambio;
function _despFiltroFecha(){
  const v=($('#desp-fecha')||{}).value; if(!v)return null;
  const hoy=fechaHoyGT();
  const man=(()=>{const d=new Date(hoy+'T12:00:00');d.setDate(d.getDate()+1);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');})();
  const diaDe=(x,entregado)=>entregado?fechaLocalDe(x.entregaInfo&&x.entregaInfo.fecha):_fechaDebida(x);
  // Ruta de hoy: lo pendiente para hoy (o atrasado) + lo que se ENTREGÓ hoy.
  if(v==='hoy')return {conEntregados:true,pasa:(x,ent)=>ent?fechaLocalDe(x.entregaInfo&&x.entregaInfo.fecha)===hoy:_delDia(x)};
  if(v==='atrasadas')return {pasa:(x,ent)=>!ent&&_diasAtrasada(x)>0};
  if(v==='manana')return {pasa:(x,ent)=>!ent&&_fechaProg(x)===man};
  if(v==='dia'){ const d=($('#desp-fecha-dia')||{}).value||hoy; return {dia:d,pasa:(x,ent)=>diaDe(x,ent)===d}; }
  return null;
}
function renderDespachos(){
  // poblar selector de pilotos
  const selPil=$('#desp-piloto');
  if(selPil&&selPil.dataset.built!=='1'){
    selPil.innerHTML='<option value="">Todos</option>'+pilotos.map(p=>`<option value="${p.id}">${p.nombre}</option>`).join('');
    selPil.dataset.built='1';
  }
  const fEstado=$('#desp-estado')?.value,fPiloto=$('#desp-piloto')?.value;
  const _fFecha=_despFiltroFecha();
  let lista=docsDespachables().filter(d=>{
    if(fEstado){if(estadoEntrega(d)!==fEstado)return false;}
    else if(estadoEntrega(d)==='entregado'&&!(_fFecha&&(_fFecha.dia||_fFecha.conEntregados)))return false; // por defecto, ocultar los ya entregados (salvo al ver un día o la ruta de hoy)
    if(fPiloto&&String(d.pilotoId||'')!==fPiloto)return false;
    if(_fFecha&&!_fFecha.pasa(d,estadoEntrega(d)==='entregado'))return false;
    return true;
  });
  // KPIs
  const todos=docsDespachables();
  // Limpiar selección de documentos que ya no se pueden asignar (entregados/anulados).
  const _asignables=new Set(todos.filter(d=>estadoEntrega(d)!=='entregado').map(d=>d.id));
  [..._despSel].forEach(id=>{if(!_asignables.has(id))_despSel.delete(id);});
  const activos=todos.filter(d=>estadoEntrega(d)!=='entregado'); // los que realmente falta despachar
  const sinAsig=todos.filter(d=>estadoEntrega(d)==='sin').length;
  const enRuta=todos.filter(d=>estadoEntrega(d)==='ruta').length;
  const entregadosHoy=todos.filter(d=>estadoEntrega(d)==='entregado'&&fechaLocalDe(d.entregaInfo?.fecha)===fechaHoyGT()).length;
  const k=[
    {ic:sinAsig?'i-warn':'i-lime',svg:'<rect x="1" y="3" width="15" height="13"/><path d="M16 8h4l3 3v5h-7V8z"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/>',lbl:'Sin asignar',val:sinAsig,sub:'esperan piloto'},
    {ic:'i-warn',svg:'<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',lbl:'En ruta',val:enRuta,sub:'en camino'},
    {ic:'i-green',svg:'<path d="M9 12l2 2 4-4"/><circle cx="12" cy="12" r="10"/>',lbl:'Entregados hoy',val:entregadosHoy,sub:'completados'},
    {ic:'i-blue',svg:'<rect x="1" y="3" width="15" height="13"/><path d="M16 8h4l3 3v5h-7V8z"/>',lbl:'Total a despachar',val:activos.length,sub:'documentos activos'},
  ];
  $('#desp-kpis').innerHTML=k.map(x=>`<div class="kpi"><div class="ic ${x.ic}"><svg viewBox="0 0 24 24" stroke="currentColor">${x.svg}</svg></div><div class="k-lbl">${x.lbl}</div><div class="k-val num">${x.val}</div><div class="k-sub">${x.sub}</div></div>`).join('');
  // Paradas manuales pendientes: van en la misma tabla, dentro del grupo de
  // su piloto y en su orden de ruta (antes salían en un panel aparte).
  // Estado de una parada para el filtro "Estado": no se preparan ni se
  // cargan, así que solo son Sin asignar, Asignado o Entregado (completada).
  const _estPar=p=>(p.hecha&&!(p.hechaInfo&&p.hechaInfo.noHecha))?'entregado':(p.pilotoId==null?'sin':'asignado');
  const _parTabla=(typeof paradasRuta!=='undefined'?paradasRuta:[]).filter(p=>{
    if(fPiloto&&String(p.pilotoId||'')!==fPiloto)return false;
    if(fEstado&&_estPar(p)!==fEstado)return false;
    if(p.hecha){
      if(_estPar(p)!=='entregado')return false;
      // Completadas: con "Entregado" se ven (según la fecha elegida); sin
      // filtro de estado, solo en "Ruta de hoy" (las de hoy) o un día elegido.
      const fh=fechaLocalDe(p.hechaFecha);
      if(_fFecha&&_fFecha.dia)return fh===_fFecha.dia;
      if(_fFecha&&_fFecha.conEntregados)return fh===fechaHoyGT();
      if(_fFecha)return false;
      return fEstado==='entregado';
    }
    return !_fFecha||_fFecha.pasa(p,false);
  });
  _parTabla.forEach(p=>lista.push({_parada:p,pilotoId:p.pilotoId??null,ordenRuta:p.ordenRuta,numero:0}));
  // Agrupar por piloto: primero los "Sin asignar", luego cada piloto por
  // nombre; dentro de cada grupo, por orden de ruta y luego por número.
  const _nomPil=pid=>{if(pid==null)return '';const pl=pilotos.find(p=>p.id===pid);return (pl&&pl.nombre)||_nombreRepartidor(pid)||('Piloto #'+pid);};
  lista.sort((a,b)=>{
    const ga=a.pilotoId==null?0:1, gb=b.pilotoId==null?0:1;
    if(ga!==gb)return ga-gb;
    const na=_nomPil(a.pilotoId), nb=_nomPil(b.pilotoId);
    if(na!==nb)return na.localeCompare(nb,'es');
    // Sin asignar: primero lo más próximo a entregar (sin fecha = hoy).
    if(a.pilotoId==null&&b.pilotoId==null){
      const fa=_fechaProg(a._parada||a)||fechaHoyGT(), fb=_fechaProg(b._parada||b)||fechaHoyGT();
      if(fa!==fb)return fa<fb?-1:1;
    }
    const ra=a.ordenRuta??999,rb=b.ordenRuta??999;
    if(ra!==rb)return ra-rb;
    return (a.numeroDte||a.numero||0)-(b.numeroDte||b.numero||0);
  });
  $('#desp-empty').style.display=lista.length?'none':'block';
  const docNum=d=>d.serie?d.serie+'-'+d.numeroDte:refPed(d); // NP-/NE-/PED-
  const tipoCorto={cambiaria:'Factura',envio:'N. envío',prestamo:'N. préstamo'};
  // Riesgo de hora: se calcula por piloto (dentro de la ruta de cada uno).
  const _riskDesp=new Set();
  {const porPil={};lista.forEach(d=>{if(d._parada)return;const k=d.pilotoId||'_';(porPil[k]=porPil[k]||[]).push(d);});
   Object.values(porPil).forEach(g=>_riesgosHora(g).forEach(id=>_riskDesp.add(id)));}
  // Encabezado de cada grupo (piloto): cantidad, total y cuántas van en ruta.
  const _grupos={};lista.forEach(d=>{const k=d.pilotoId==null?'_':String(d.pilotoId);(_grupos[k]=_grupos[k]||[]).push(d);});
  let _grupoPrev=null;
  const _encabezado=d=>{
    const k=d.pilotoId==null?'_':String(d.pilotoId);
    if(k===_grupoPrev)return '';
    _grupoPrev=k;
    const gAll=_grupos[k], g=gAll.filter(x=>!x._parada), nPar=gAll.length-g.length, tot=g.reduce((s,x)=>s+(x.totales?.total||0),0);
    const enR=g.filter(x=>estadoEntrega(x)==='ruta').length, entr=g.filter(x=>estadoEntrega(x)==='entregado').length;
    const noE=g.filter(x=>estadoEntrega(x)!=='entregado'&&x.entregaInfo&&x.entregaInfo.noEntregado).length;
    const parc=g.filter(x=>typeof tieneParcial==='function'&&tieneParcial(x)).length;
    const sinA=d.pilotoId==null;
    return `<tr class="desp-grupo" data-grupo-key="pil:${k}"><td colspan="9" style="background:${sinA?'#fdf3d8':'var(--surface-2,#f4f7ef)'};padding:9px 14px;border-top:2px solid var(--line-strong)">
      <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">
        <span style="font-weight:800;font-size:13.5px">${sinA?'⏳ Sin asignar':'🚚 '+escHtml(_nomPil(d.pilotoId))}</span>${sinA?'':_despVehHTML(d.pilotoId,_despVehFecha())}
        <span style="font-size:12px;color:var(--muted)">${g.length} entrega${g.length!==1?'s':''}${nPar?' + '+nPar+' parada'+(nPar!==1?'s':''):''} · ${money(tot)}${enR?' · '+enR+' en ruta':''}${entr?' · '+entr+' entregada'+(entr!==1?'s':''):''}${noE?` · <b style="color:var(--danger)">${noE} no se pudo entregar</b>`:''}${parc?` · <b style="color:#a35a00">${parc} con entrega parcial</b>`:''}</span>
        ${canAsignarPiloto()?`<span style="margin-left:auto;display:flex;gap:6px;flex-wrap:wrap">
          ${!sinA?`<button class="btn btn-primary btn-sm" onclick="openOrdenRuta(${d.pilotoId})" title="Poner el orden de visita de este piloto (subir/bajar)">↕ Ordenar ruta</button>
          <button class="btn btn-ghost btn-sm" onclick="ordenarCercaniaDespachos(${d.pilotoId})" title="Numerar automáticamente de la más cercana a la más lejana (solo clientes con ubicación en el mapa)">🧭 Por cercanía</button>`:''}
          <button class="btn btn-ghost btn-sm" onclick="despSelGrupo('${k}')" title="Marcar todas las entregas de este grupo">Seleccionar grupo</button></span>`:''}
      </div></td></tr>`;
  };
  $('#t-despachos').innerHTML=lista.map(d=>{
    const _enc=_encabezado(d);
    if(d._parada){
      const p=d._parada;
      const hora=p.horaLimite?`<span style="font-size:11px;font-weight:700;color:var(--warn);white-space:nowrap">⏰ antes de ${escHtml(p.horaLimite)}</span>`:'';
      const eta=p.eta?`<span style="font-size:11px;color:var(--muted);white-space:nowrap">🕐 llega ~${escHtml(p.eta)}</span>`:'';
      const _fallo=p.hechaInfo&&p.hechaInfo.noHecha;
      const _hecha=p.hecha&&!_fallo;
      const [pen,pec]=_hecha?['Completada','b-ok']:_fallo?['No se pudo hacer','b-danger']:(p.pilotoId==null?ESTADO_ENTREGA.sin:ESTADO_ENTREGA.asignado);
      const _hHecha=_hecha&&p.hechaFecha?(()=>{const t=fdatehora(p.hechaFecha);return fechaLocalDe(p.hechaFecha)===fechaHoyGT()?'hoy '+t.slice(11):t;})():'';
      return _enc+`<tr data-desp-grupo="${p.pilotoId==null?'_':p.pilotoId}"${_diasAtrasada(p)?' class="fila-atrasada"':''}>
        <td></td>
        <td class="num" style="font-weight:700;color:var(--green)">${p.ordenRuta!=null?'#'+p.ordenRuta:'—'}</td>
        <td style="font-weight:600">Parada<div style="font-size:10.5px;color:var(--muted)">${escHtml(p.motivo||'Otro')}</div></td>
        <td>${escHtml(p.titulo)}${fechaProgHTML(p,false)}${notaRojaHTML(p.nota)}${(hora||eta)?`<div style="margin-top:2px;display:flex;flex-direction:column;gap:1px">${hora}${eta}</div>`:''}${paradaNoHechaTxt(p)}</td>
        <td style="color:var(--muted);font-size:12px;max-width:170px;white-space:normal">${p.direccion?escHtml(p.direccion):'—'}</td>
        <td class="num" style="color:var(--muted-2)">—</td>
        <td>${escHtml(_nomPil(p.pilotoId))}</td>
        <td><span class="badge ${pec}">${pen}</span>${_hHecha?`<div style="font-size:11px;color:var(--muted);margin-top:3px;white-space:nowrap">🕐 ${_hHecha}</div>`:''}</td>
        <td>${_hecha?`<span style="font-size:11.5px;color:var(--muted)">${escHtml([(p.hechaInfo&&p.hechaInfo.atendio)?'Atendió '+p.hechaInfo.atendio:'',(p.hechaInfo&&p.hechaInfo.resultado)||''].filter(Boolean).join(' · ')||'✓ Hecha')}</span>`:canAsignarPiloto()?_menuAccDesp('dropdsp-par-'+p.id,[...(p.pilotoId==null?[`<button class="act-primary" onclick="openEditarParada(${p.id})">👤 Asignar repartidor</button>`]:[]),`<button${p.pilotoId==null?'':' class="act-primary"'} onclick="paradaHecha(${p.id})">✓ Completar</button>`,`<button onclick="openEditarParada(${p.id})">✎ Editar</button>`,'<div class="act-sep"></div>',`<button class="act-danger" onclick="borrarParadaUI(${p.id})">✕ Borrar</button>`]):''}</td>
      </tr>`;
    }
    const est=estadoEntrega(d);const [en,ec]=ESTADO_ENTREGA[est];
    const piloto=pilotos.find(p=>p.id===d.pilotoId);
    // Todo en un solo menú "Acciones ▾" (antes eran 3-4 botones por fila).
    const _it=[];
    if(est!=='entregado'&&canAsignarPiloto())_it.push(`<button class="act-primary" onclick="asignarDespacho(${d.id})">${d.pilotoId?'Reasignar':'Asignar'}</button>`);
    if(est!=='entregado'&&canAsignarPiloto())_it.push(`<button onclick="programarFechaDespacho(${d.id})">📅 ${_fechaProg(d)?'Cambiar fecha':'Programar fecha'}</button>`);
    _it.push(`<button onclick="verDoc(${d.id})">Ver documento</button>`);
    if(canAsignarPiloto()&&est!=='sin')_it.push(`<button onclick="regresarEntrega(${d.id})">↩ Regresar a Asignado</button>`);
    const _peligro=[];
    if(canAsignarPiloto()&&d.pilotoId!=null)_peligro.push(`<button class="act-danger" onclick="desasignarDespacho(${d.id})">✕ Desasignar</button>`);
    // Sacarla de Despachos (no va a domicilio): no se borra ni se anula.
    if(canAsignarPiloto()&&est==='sin')_peligro.push(`<button class="act-danger" onclick="quitarDeDespacho(${d.id})">✕ Quitar de Despachos</button>`);
    if(_peligro.length)_it.push('<div class="act-sep"></div>',..._peligro);
    const acts=_menuAccDesp('dropdsp-'+d.id,_it);
    const chk=(canAsignarPiloto()&&est!=='entregado')?`<input type="checkbox" class="desp-chk" data-id="${d.id}" ${_despSel.has(d.id)?'checked':''} onclick="despToggleSel(${d.id},this.checked)">`:'';
    return _enc+`<tr data-desp-grupo="${d.pilotoId==null?'_':d.pilotoId}"${est!=='entregado'&&_diasAtrasada(d)?' class="fila-atrasada"':''}>
      <td style="text-align:center">${chk}</td>
      <td class="num" style="font-weight:700;color:var(--green)">${d.ordenRuta!=null?'#'+d.ordenRuta:'—'}</td>
      <td style="font-weight:600">${docNum(d)}<div style="font-size:10.5px;color:var(--muted)">${tipoCorto[d.tipoDoc]}</div>${empTag(d.empresa)}</td>
      <td>${d.clienteComercial||d.clienteNombre}${fechaProgHTML(d,est==='entregado')}${notaRojaHTML(d.notaEntrega)}${(()=>{const b=_horaBadge(d,_riskDesp),e=_etaBadge(d);return (b||e)?`<div style="margin-top:2px;display:flex;flex-direction:column;gap:1px">${b}${e}</div>`:'';})()}${typeof noEntregadoTxt==='function'?noEntregadoTxt(d):''}${typeof parcialTxt==='function'?parcialTxt(d):''}</td>
      <td style="color:var(--muted);font-size:12px;max-width:170px;white-space:normal">${dirEntrega(d)}</td>
      <td class="num" style="font-weight:600">${money(d.totales.total)}</td>
      <td>${piloto?piloto.nombre:'<span style="color:var(--muted-2)">—</span>'}</td>
      <td><span class="badge ${ec}">${en}</span>${est==='entregado'&&horaEntregaTxt(d)?`<div style="font-size:11px;color:var(--muted);margin-top:3px;white-space:nowrap">🕐 ${horaEntregaTxt(d)}</div>`:''}</td>
      <td>${acts}</td>
    </tr>`;
  }).join('');
  enhanceTable('t-despachos');
  _despActualizarBulk();
  const selall=document.getElementById('desp-selall');if(selall)selall.checked=false;
  renderParadasPanel();
  renderConciliacion();
}
window.renderDespachos=renderDespachos;
// ---- Ordenar a mano la ruta de un piloto (entregas + paradas) ----
// Lista todo lo pendiente del piloto en su orden actual (los que no tienen
// número van al final) y se sube/baja con ▲▼. Al guardar se numera 1..n.
let _ordRuta=null;
function openOrdenRuta(pid){
  if(!canAsignarPiloto()){toast('Sin permiso','Solo Logística ordena las rutas',true);return;}
  const _r=_rutaParaOrdenar(pid);
  const docs=_r.docs.map(d=>({t:'d',o:d}));
  const pars=_r.pars.map(p=>({t:'p',o:p}));
  const items=docs.concat(pars).sort((a,b)=>(a.o.ordenRuta??999)-(b.o.ordenRuta??999));
  if(!items.length){toast('Sin pendientes','Ese piloto no tiene entregas ni paradas pendientes'+(_r.dia?' para el '+fdate(_r.dia+'T12:00:00'):'')+'.',false);return;}
  _ordRuta={pid,items};
  openMod('↕ Ordenar ruta · '+escHtml(_nombreRepartidor(pid)||(pilotos.find(p=>p.id===pid)||{}).nombre||'')+(_r.dia?' · '+(_r.dia===_despManana()?'mañana':fdate(_r.dia+'T12:00:00')):''),
    `<p style="font-size:12.5px;color:var(--muted);margin-bottom:10px">Subí o bajá cada parada con las flechas. El #1 es la primera visita. Al guardar, el repartidor la ve en ese orden.</p><div id="ord-lista"></div>`,
    ()=>{
      const sel=_ordRuta; if(!sel)return;
      sel.items.forEach((it,i)=>{
        const n=i+1;
        if(it.t==='d'){it.o.ordenRuta=n;it.o.etaEntrega=null;if(typeof guardarDocumento==='function')guardarDocumento(it.o);}
        else{it.o.ordenRuta=n;it.o.eta=null;if(typeof guardarParadaRuta==='function')guardarParadaRuta(it.o);}
      });
      logAudit('Ruta ordenada a mano',(_nombreRepartidor(sel.pid)||'piloto '+sel.pid)+' · '+sel.items.length+' paradas');
      closeMod();renderDespachos();
      toast('✓ Ruta ordenada',sel.items.length+' paradas numeradas del 1 al '+sel.items.length);
    });
  _ordPintar();
}
window.openOrdenRuta=openOrdenRuta;
function _ordPintar(){
  const box=document.getElementById('ord-lista'); if(!box||!_ordRuta)return;
  const its=_ordRuta.items, n=its.length;
  box.innerHTML=its.map((it,i)=>{
    const o=it.o;
    const tit=it.t==='d'?escHtml(o.clienteComercial||o.clienteNombre||''):'📌 '+escHtml(o.titulo||'');
    const sub=it.t==='d'?escHtml(((o.serie&&o.numeroDte)?o.serie+'-'+o.numeroDte:refPed(o))+' · '+(dirEntrega(o)||'')):(paradaMotivoTag(o)+' '+escHtml(o.direccion||''));
    return `<div style="display:flex;align-items:center;gap:10px;padding:8px 6px;border-bottom:1px solid var(--line)">
      <span style="flex:0 0 30px;font-weight:800;color:var(--green);text-align:center">#${i+1}</span>
      <div style="flex:1;min-width:0"><div style="font-weight:600;font-size:13px">${tit}</div><div style="font-size:11.5px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${sub}</div></div>
      <button type="button" class="btn btn-ghost btn-sm" ${i===0?'disabled':''} onclick="_ordMover(${i},-1)" title="Subir">▲</button>
      <button type="button" class="btn btn-ghost btn-sm" ${i===n-1?'disabled':''} onclick="_ordMover(${i},1)" title="Bajar">▼</button>
    </div>`;
  }).join('');
}
function _ordMover(i,dir){
  if(!_ordRuta)return; const its=_ordRuta.items, j=i+dir;
  if(j<0||j>=its.length)return;
  [its[i],its[j]]=[its[j],its[i]];
  _ordPintar();
}
window._ordMover=_ordMover;
// Marca (o desmarca, si ya estaban todas) las entregas de un grupo de piloto.
function despSelGrupo(k){
  const chks=[...document.querySelectorAll('#t-despachos tr[data-desp-grupo="'+k+'"] .desp-chk')].filter(c=>c.closest('tr').style.display!=='none');
  if(!chks.length)return;
  const marcar=chks.some(c=>!c.checked);
  chks.forEach(c=>{c.checked=marcar;despToggleSel(Number(c.dataset.id),marcar);});
}
window.despSelGrupo=despSelGrupo;

// ---- Panel de paradas manuales (banco, recolección, etc.) para logística/admin ----
function renderParadasPanel(){
  const box=$('#desp-paradas-panel');if(!box)return;
  // Las paradas ahora van dentro de la tabla de Despachos, en el grupo de su
  // piloto. Este panel aparte queda apagado.
  box.style.display='none';return;
  const fPiloto=$('#desp-piloto')?.value;
  let pend=(typeof paradasRuta!=='undefined'?paradasRuta:[]).filter(p=>!p.hecha);
  if(fPiloto)pend=pend.filter(p=>String(p.pilotoId||'')===fPiloto);
  if(!pend.length){box.style.display='none';return;}
  box.style.display='';
  pend.sort((a,b)=>(a.ordenRuta??999)-(b.ordenRuta??999));
  const row=p=>{
    const pil=pilotos.find(x=>x.id===p.pilotoId);
    const hora=p.horaLimite?`<span style="font-size:11px;font-weight:700;color:var(--warn);white-space:nowrap">⏰ antes de ${p.horaLimite}</span>`:'';
    const eta=p.eta?`<span style="font-size:11px;color:var(--muted);white-space:nowrap">🕐 llega ~${p.eta}</span>`:'';
    const ubic=p.lat!=null?'📍 en mapa':'<span style="color:var(--muted-2)">sin ubicación</span>';
    return `<tr>
      <td class="num" style="font-weight:700;color:var(--green)">${p.ordenRuta!=null?'#'+p.ordenRuta:'—'}</td>
      <td style="font-weight:600">${paradaMotivoTag(p)?paradaMotivoTag(p)+' ':''}${escHtml(p.titulo)}${p.nota?`<div style="font-size:10.5px;color:var(--muted)">${escHtml(p.nota)}</div>`:''}${(hora||eta)?`<div style="margin-top:2px;display:flex;flex-direction:column;gap:1px">${hora}${eta}</div>`:''}</td>
      <td style="color:var(--muted);font-size:12px;max-width:170px;white-space:normal">${p.direccion?escHtml(p.direccion):'—'}</td>
      <td style="font-size:12px">${ubic}</td>
      <td>${pil?escHtml(pil.nombre):'<span style="color:var(--muted-2)">—</span>'}</td>
      <td><div class="acts">
        <button class="btn btn-primary btn-sm" onclick="paradaHecha(${p.id})">✓ Hecha</button>
        <button class="btn btn-ghost btn-sm" style="color:var(--danger)" onclick="borrarParadaUI(${p.id})">✕ Borrar</button>
      </div></td>
    </tr>`;
  };
  box.innerHTML=`<div class="panel-head"><h3>🧭 Paradas manuales de ruta</h3><span style="font-size:12px;color:var(--muted)">${pend.length} parada${pend.length!==1?'s':''} pendiente${pend.length!==1?'s':''}</span></div>
    <table><thead><tr><th>Ruta</th><th>Parada</th><th>Dirección</th><th>Mapa</th><th>Piloto</th><th>Acciones</th></tr></thead><tbody>${pend.map(row).join('')}</tbody></table>`;
}
window.renderParadasPanel=renderParadasPanel;

// ---- Conciliación de cobros en ruta (3 estados) ----
// Cobros en ruta por conciliar. Desde dic-2026 viven en Cobros → pestaña
// "Cobros en ruta" (contabilidad los procesa ahí). Logística los recibe en el
// módulo Cuadre. En Despachos solo queda un aviso con el enlace.
function _cbRutaPend(){ return (typeof deEmpresa==='function'?deEmpresa(cobrosRuta):cobrosRuta).filter(c=>c.estado!=='procesado'); }
function _cbRutaBadge(){
  const b=document.getElementById('cb-tab-ruta'); if(!b)return;
  const n=_cbRutaPend().filter(c=>c.estado==='recibido').length;
  b.innerHTML='Cobros en ruta'+(n?` <span class="badge b-warn" style="margin-left:4px">${n}</span>`:'');
}
window._cbRutaBadge=_cbRutaBadge;
function renderConciliacion(destino){
  // Despachos: solo un aviso que lleva a Cobros.
  if(!destino||destino==='desp-conciliacion'){
    const av=$('#desp-conciliacion'); if(!av)return;
    const pend=_cbRutaPend();
    if(!pend.length){av.style.display='none';return;}
    const tot=pend.reduce((s,c)=>s+(Number(c.monto)||0),0), porProc=pend.filter(c=>c.estado==='recibido').length;
    const verCobros=typeof tienePermiso==='function'&&tienePermiso('cobros');
    av.style.display='';
    av.innerHTML=`<div class="panel-body" style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:12px 16px">
      <span style="font-size:13px">🏦 <b>${pend.length}</b> cobro${pend.length!==1?'s':''} en ruta sin procesar · <b>${money(tot)}</b>${porProc?` · ${porProc} listo${porProc!==1?'s':''} para contabilidad`:''}</span>
      <span style="flex:1"></span>
      <button class="btn btn-ghost btn-sm" onclick="go('cuadre')">Recibir en Cuadre</button>
      ${verCobros?`<button class="btn btn-primary btn-sm" onclick="go('cobros');setCbTab('ruta')">Ver en Cobros →</button>`:''}
    </div>`;
    return;
  }
  const box=document.getElementById(destino);if(!box)return;
  const pend=_cbRutaPend();
  const _btnCobroManual=(canRegistrarAbono()||canAsignarPiloto()||currentRole==='admin')?`<button class="btn btn-ghost btn-sm" style="margin-left:auto" onclick="openCobroRutaManual()" title="Un piloto cobró una factura que no iba en su entrega (por ejemplo una anterior)">➕ Registrar cobro en ruta</button>`:'';
  if(!pend.length){box.innerHTML=`<div class="panel-head"><h3>🏦 Cobros en ruta</h3>${_btnCobroManual}</div><div class="empty">No hay cobros en ruta pendientes de procesar.</div>`;return;}
  const EST={cobrado:['Por depositar (piloto)','b-muted'],depositado:['Depositado por piloto','b-info'],recibido:['Recibido por logística','b-warn']};
  const puedeProcesar=canRegistrarAbono(); // contabilidad
  // Primero los listos para procesar.
  pend.sort((a,b)=>({recibido:0,depositado:1,cobrado:2}[a.estado]??3)-({recibido:0,depositado:1,cobrado:2}[b.estado]??3)||String(b.fecha||'').localeCompare(String(a.fecha||'')));
  const row=c=>{
    const [en,ec]=EST[c.estado]||[c.estado,'b-muted'];
    let btn='';
    if(c.estado==='cobrado')btn='<span style="font-size:11px;color:var(--muted-2)">Piloto debe depositar o entregarlo en Cuadre</span>';
    else if(c.estado==='recibido'&&puedeProcesar){const _n=_cobrosMismoRecibo(c).length;btn=`<button class="btn btn-primary btn-sm" onclick="procesarCobro(${c.id})">${_n>1?'Procesar recibo ('+_n+' facturas)':'Procesar abono'}</button>`;}
    else if(c.estado==='depositado')btn='<span style="font-size:11px;color:var(--muted-2)">Espera que logística lo reciba en Cuadre</span>';
    else if(c.estado==='recibido')btn='<span style="font-size:11px;color:var(--muted-2)">Espera contabilidad</span>';
    // Otra factura pagada con el MISMO recibo/cheque (ej. una anterior del cliente).
    if(canRegistrarAbono()||canAsignarPiloto()||currentRole==='admin')btn+=` <button class="btn btn-ghost btn-sm" style="margin-top:4px" onclick="cobroOtraFacturaDe(${c.id})" title="El cliente pagó otra factura con este mismo recibo/cheque">➕ Otra factura</button>`;
    return `<tr>
      <td style="font-weight:600;font-size:12.5px">${c.docNum}<div style="font-size:10.5px;color:var(--muted)">${c.cliente}</div></td>
      <td style="font-size:12px">${c.modo==='efectivo'?'💵 Efectivo':'🏦 Cheque '+(c.cheque||'')}<div style="font-size:10.5px;color:var(--muted)">Recibo ${c.noRecibo}${c.noBoleta?' · Boleta '+c.noBoleta:''}</div></td>
      <td style="font-size:12px;color:var(--muted)">${c.piloto}</td>
      <td class="num" style="font-weight:700">${money(c.monto)}</td>
      <td><span class="badge ${ec}">${en}</span></td>
      <td>${btn}</td>
    </tr>`;
  };
  const totalPend=pend.reduce((s,c)=>s+c.monto,0);
  box.innerHTML=`<div class="panel-head"><h3>🏦 Cobros en ruta por procesar</h3><span style="font-size:12px;color:var(--muted)">${pend.length} cobro${pend.length!==1?'s':''} · ${money(totalPend)}</span>${_btnCobroManual}</div>
    <div style="padding:11px 18px 0;font-size:11.5px;color:var(--muted)">Flujo: <b>Cobrado</b> (el piloto entrega recibo) → <b>Depositado</b> (agrega la boleta en su cierre) → <b>Recibido</b> (logística lo recibe en <b>Cuadre</b>) → <b>Procesado</b> (contabilidad aplica el abono aquí)</div>
    <table><thead><tr><th>Documento</th><th>Pago</th><th>Piloto</th><th>Monto</th><th>Estado</th><th>Acción</th></tr></thead><tbody>${pend.map(row).join('')}</tbody></table>`;
}
window.renderConciliacion=renderConciliacion;

// Después de recibir/procesar un cobro en ruta: redibujar donde esté la persona.
function _rerenderCobroRuta(){
  const v=(document.querySelector('.view.active')||{}).id||'';
  if(v==='v-cobros'&&typeof renderCobros==='function')renderCobros();
  else if(v==='v-cuadre'&&typeof renderCuadre==='function')renderCuadre();
  else if(typeof renderDespachos==='function')renderDespachos();
}
window._rerenderCobroRuta=_rerenderCobroRuta;
// Logística confirma que recibió la boleta + recibo físico
function recibirCobro(id){
  if(!(canAsignarPiloto()||currentRole==='admin')){toast('Sin permiso','Solo Logística confirma la recepción',true);return;}
  const c=cobrosRuta.find(x=>x.id===id);if(!c||c.estado!=='depositado')return;
  c.estado='recibido';c.recibidoPor=currentUser;c.recibidoFecha=new Date().toISOString();
  logAudit('Cobro en ruta recibido',c.docNum+' · '+c.cliente+' · Boleta '+c.noBoleta+' · '+money(c.monto));
  _rerenderCobroRuta();
  toast('✓ Recepción confirmada',c.docNum+' · pasa a contabilidad');
  if(typeof guardarCobroRuta==='function')guardarCobroRuta(c);
}
window.recibirCobro=recibirCobro;

// Contabilidad procesa: recién aquí se crea el abono real en la factura
function procesarCobro(id){
  if(!canRegistrarAbono()){toast('Sin permiso','Solo Contabilidad procesa el abono',true);return;}
  const c=cobrosRuta.find(x=>x.id===id);if(!c||c.estado!=='recibido')return;
  // Mismo recibo con varias facturas (ej. un cheque que pagó 2 facturas):
  // se procesan JUNTAS para que el banco registre UN solo depósito por el total.
  const _hnos=_cobrosMismoRecibo(c);
  if(_hnos.length>1)return _procesarCobroGrupo(_hnos);
  const d=documentos.find(x=>x.id===c.docId);if(!d){toast('Documento no encontrado',null,true);return;}
  _compFoto=null;
  const ai=arInfo(d);const saldo=ai.saldo;
  const hoy=fechaHoyGT();
  const docNum=d.serie?d.serie+'-'+d.numeroDte:'PED-'+padn(d.numero);
  const metodoCobro=c.modo==='efectivo'?'Efectivo':'Cheque';
  const refDefault='Cobrado en ruta · Boleta '+c.noBoleta+(c.cheque?' · Cheque '+c.cheque:'');
  openMod('Procesar abono · '+docNum,
    `<div class="note n-ok" style="margin-bottom:13px"><svg viewBox="0 0 24 24"><path d="M9 12l2 2 4-4"/><circle cx="12" cy="12" r="10"/></svg><span>Cobro en ruta de <b>${c.piloto}</b> · Recibo ${c.noRecibo} · Boleta ${c.noBoleta}. Verificá los datos y aplicá el abono a la factura.</span></div>
     <p style="font-size:12.5px;color:var(--muted);margin-bottom:14px">${d.clienteComercial||d.clienteNombre} · Saldo pendiente: <b style="color:var(--ink)">${money(saldo)}</b></p>
     <div class="row"><div><label>No. de recibo</label><input id="ab-recibo" value="${c.noRecibo||''}"></div><div><label>Fecha</label><input id="ab-fecha" type="date" value="${c.fecha?c.fecha.slice(0,10):hoy}"></div></div>
     <div class="row"><div><label>Monto del abono</label><input id="ab-monto" type="number" step="0.01" value="${c.monto.toFixed(2)}"></div><div><label>Método</label><select id="ab-met"><option ${metodoCobro==='Efectivo'?'selected':''}>Efectivo</option><option>Transferencia</option><option ${metodoCobro==='Cheque'?'selected':''}>Cheque</option><option>Depósito</option><option>Tarjeta</option></select></div></div>
     <div class="row"><div><label>Referencia / No. boleta / cheque</label><input id="ab-ref" value="${refDefault}"></div></div>
     <div class="row">${selectorCuentaBancoHTML('ab-cuenta','¿A qué cuenta entró el dinero?',null,d.empresa||'SEFE')}</div>
     ${compFotoHTML()}
     <div class="note n-danger" id="ab-err" style="display:none;margin-bottom:0"><svg viewBox="0 0 24 24"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4M12 17h.01"/></svg><span></span></div>`,
    ()=>{
      const monto=Number($('#ab-monto').value);
      if(!(monto>0)){$('#ab-err').style.display='flex';$('#ab-err').querySelector('span').textContent='El monto debe ser mayor a cero';return;}
      if(!($('#ab-cuenta')?.value)){$('#ab-err').style.display='flex';$('#ab-err').querySelector('span').textContent='Elegí la cuenta de banco a la que entró el dinero';return;}
      // Interruptor: sin la tabla de saldo a favor, se mantiene el bloqueo viejo.
      if(!window._saldoFavorTabla && monto>saldo+0.001){$('#ab-err').style.display='flex';$('#ab-err').querySelector('span').textContent='El abono no puede superar el saldo de '+money(saldo);return;}
      // Sobrepago: se aplica hasta el saldo y el resto queda como saldo a favor
      // del cliente. El banco registra lo que el piloto depositó de verdad.
      const aplicado=Math.min(monto,Math.max(0,saldo));
      const exceso=Math.round((monto-aplicado)*100)/100;
      const _cta=$('#ab-cuenta')?.value||null, _fecha=$('#ab-fecha').value||hoy;
      const _rec=$('#ab-recibo').value.trim(), _met=$('#ab-met').value, _ref=$('#ab-ref').value;
      if(aplicado>0.001){
        d.abonos=d.abonos||[];
        const _ab={fecha:_fecha,monto:aplicado,metodo:_met,referencia:_ref,
          noRecibo:_rec,comprobante:_compFoto,cuentaBancoId:_cta,
          registradoPor:currentUser,registradoEl:new Date().toISOString(),anulado:false,origenCobroRuta:c.id,empresa:d.empresa||empresaParaNuevo()};
        d.abonos.push(_ab);
        d.estadoPago=arInfo(d).estado;
        if(typeof guardarAbono==='function')guardarAbono(d.id,_ab);
        if(typeof guardarDocumento==='function')guardarDocumento(d);
      }
      if(exceso>0.001){
        const _cr={clienteId:d.clienteId,tipo:'ingreso',monto:exceso,fecha:_fecha,documentoId:d.id,
          noRecibo:_rec,metodo:_met,referencia:_ref,cuentaBancoId:_cta,
          concepto:'Sobrepago en ruta recibo '+(_rec||'—')+' · '+(d.clienteComercial||d.clienteNombre),
          registradoPor:currentUser,registradoEl:new Date().toISOString(),anulado:false,empresa:d.empresa||empresaParaNuevo()};
        creditosCliente=creditosCliente||[];creditosCliente.push(_cr);
        if(typeof guardarCredito==='function')guardarCredito(_cr);
      }
      // Movimiento de banco por lo que realmente entró (depósito completo)
      if(_cta&&typeof registrarMovimientoBanco==='function'){
        registrarMovimientoBanco({cuentaId:_cta,tipo:'entrada',monto,
          concepto:'Cobro en ruta '+(_rec||'')+' · '+(d.clienteComercial||d.clienteNombre)+(exceso>0.001?' (incluye saldo a favor '+money(exceso)+')':''),
          categoria:'cobro',origen:'cobro',origenId:d.id,referencia:_ref,fecha:_fecha});
      }
      c.estado='procesado';c.procesadoPor=currentUser;c.procesadoFecha=new Date().toISOString();
      closeMod();_rerenderCobroRuta();
      logAudit('Cobro en ruta procesado',docNum+' · '+c.cliente+' · '+money(monto)+(exceso>0.001?' (saldo a favor '+money(exceso)+')':'')+' · saldo '+money(arInfo(d).saldo));
      toast(exceso>0.001?'✓ Cobro con saldo a favor':'✓ Abono aplicado',docNum+' · '+(exceso>0.001?'saldo a favor '+money(exceso):'saldo '+money(arInfo(d).saldo)));
      if(typeof guardarCobroRuta==='function')guardarCobroRuta(c);
    });
}
window.procesarCobro=procesarCobro;

// Cobros en ruta "recibidos" con el MISMO No. de recibo y empresa que `c`
// (incluye a `c`). Un recibo/cheque que pagó varias facturas.
function _cobrosMismoRecibo(c){
  const rec=String(c.noRecibo||'').trim();
  if(!rec)return [c];
  const emp=c.empresa||'SEFE';
  const out=cobrosRuta.filter(x=>x.estado==='recibido'&&String(x.noRecibo||'').trim()===rec&&(x.empresa||'SEFE')===emp);
  return out.length?out:[c];
}
window._cobrosMismoRecibo=_cobrosMismoRecibo;
// Procesar varios cobros en ruta del mismo recibo de una vez: un abono por
// factura (cada uno ligado a su cobro) y UNA sola entrada de banco por el total,
// igual que el pago global (así cuadra con el depósito del estado de cuenta y,
// si después se anula un abono, al depósito se le descuenta sólo esa parte).
function _procesarCobroGrupo(lista){
  const filas=lista.map(c=>{const d=documentos.find(x=>x.id===c.docId);return {c,d};});
  const falta=filas.find(x=>!x.d);
  if(falta){toast('Documento no encontrado',(falta.c.docNum||'')+' · no se puede procesar el recibo',true);return;}
  _compFoto=null;
  const c0=lista[0], d0=filas[0].d, hoy=fechaHoyGT();
  const docNum=d=>d.serie?d.serie+'-'+d.numeroDte:'PED-'+padn(d.numero);
  const cheques=[...new Set(lista.map(c=>c.cheque).filter(Boolean))];
  const boletas=[...new Set(lista.map(c=>c.noBoleta).filter(Boolean))];
  const metodoCobro=lista.every(c=>c.modo==='efectivo')?'Efectivo':'Cheque';
  const refDefault='Cobrado en ruta'+(boletas.length?' · Boleta '+boletas.join(', '):'')+(cheques.length?' · Cheque '+cheques.join(', '):'');
  const total=lista.reduce((s,c)=>s+Number(c.monto||0),0);
  const filasHTML=filas.map(({c,d},i)=>`<tr>
      <td><div style="font-weight:600">${docNum(d)}</div><div style="font-size:11px;color:var(--muted-2)">${d.clienteComercial||d.clienteNombre||c.cliente||''}</div></td>
      <td class="num" style="color:var(--muted)">${money(arInfo(d).saldo)}</td>
      <td style="width:130px"><input class="pcg-monto" data-i="${i}" type="number" step="0.01" value="${Number(c.monto).toFixed(2)}" oninput="_pcgTotal()" style="text-align:right"></td>
    </tr>`).join('');
  openMod('Procesar recibo '+(c0.noRecibo||'')+' · '+lista.length+' facturas',
    `<div class="note n-ok" style="margin-bottom:13px"><svg viewBox="0 0 24 24"><path d="M9 12l2 2 4-4"/><circle cx="12" cy="12" r="10"/></svg><span>Cobro en ruta de <b>${c0.piloto||''}</b> · Recibo ${c0.noRecibo}${cheques.length?' · Cheque '+cheques.join(', '):''}. Este recibo paga <b>${lista.length} facturas</b>: se aplica un abono a cada una y entra <b>un solo depósito</b> al banco por el total.</span></div>
     <table class="no-cards" style="width:100%;margin-bottom:12px"><thead><tr><th>Factura</th><th class="num">Saldo</th><th class="num">Abono</th></tr></thead><tbody>${filasHTML}</tbody>
       <tfoot><tr><td style="font-weight:700">Total del depósito</td><td></td><td class="num" style="font-weight:700" id="pcg-total">${money(total)}</td></tr></tfoot></table>
     <div class="row"><div><label>No. de recibo</label><input id="ab-recibo" value="${c0.noRecibo||''}"></div><div><label>Fecha</label><input id="ab-fecha" type="date" value="${c0.fecha?c0.fecha.slice(0,10):hoy}"></div></div>
     <div class="row"><div><label>Método</label><select id="ab-met"><option ${metodoCobro==='Efectivo'?'selected':''}>Efectivo</option><option>Transferencia</option><option ${metodoCobro==='Cheque'?'selected':''}>Cheque</option><option>Depósito</option><option>Tarjeta</option></select></div><div><label>Referencia / No. boleta / cheque</label><input id="ab-ref" value="${refDefault}"></div></div>
     <div class="row">${selectorCuentaBancoHTML('ab-cuenta','¿A qué cuenta entró el dinero?',null,d0.empresa||'SEFE')}</div>
     ${compFotoHTML()}
     <div class="note n-danger" id="ab-err" style="display:none;margin-bottom:0"><svg viewBox="0 0 24 24"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4M12 17h.01"/></svg><span></span></div>`,
    ()=>{
      const err=t=>{$('#ab-err').style.display='flex';$('#ab-err').querySelector('span').textContent=t;};
      const montos=Array.from(document.querySelectorAll('#m-body .pcg-monto')).map(i=>Number(i.value));
      if(montos.length!==filas.length||montos.some(m=>!(m>0)))return err('Cada abono debe ser mayor a cero');
      const _cta=$('#ab-cuenta')?.value||null;
      if(!_cta)return err('Elegí la cuenta de banco a la que entró el dinero');
      if(!window._saldoFavorTabla){
        const i=filas.findIndex((x,k)=>montos[k]>arInfo(x.d).saldo+0.001);
        if(i>=0)return err('El abono de '+docNum(filas[i].d)+' supera su saldo de '+money(arInfo(filas[i].d).saldo));
      }
      const _fecha=$('#ab-fecha').value||hoy, _rec=$('#ab-recibo').value.trim(), _met=$('#ab-met').value, _ref=$('#ab-ref').value;
      const ahora=new Date().toISOString();
      let totalDep=0, excesoTot=0;
      filas.forEach(({c,d},k)=>{
        const monto=Math.round(montos[k]*100)/100; totalDep+=monto;
        const saldo=arInfo(d).saldo;
        const aplicado=Math.min(monto,Math.max(0,saldo));
        const exceso=Math.round((monto-aplicado)*100)/100;
        if(aplicado>0.001){
          d.abonos=d.abonos||[];
          const _ab={fecha:_fecha,monto:aplicado,metodo:_met,referencia:_ref,noRecibo:_rec,
            comprobante:k===0?_compFoto:null,cuentaBancoId:_cta,
            registradoPor:currentUser,registradoEl:ahora,anulado:false,origenCobroRuta:c.id,empresa:d.empresa||empresaParaNuevo()};
          d.abonos.push(_ab);
          d.estadoPago=arInfo(d).estado;
          if(typeof guardarAbono==='function')guardarAbono(d.id,_ab);
          if(typeof guardarDocumento==='function')guardarDocumento(d);
        }
        if(exceso>0.001){
          excesoTot+=exceso;
          const _cr={clienteId:d.clienteId,tipo:'ingreso',monto:exceso,fecha:_fecha,documentoId:d.id,
            noRecibo:_rec,metodo:_met,referencia:_ref,cuentaBancoId:_cta,
            concepto:'Sobrepago en ruta recibo '+(_rec||'—')+' · '+(d.clienteComercial||d.clienteNombre),
            registradoPor:currentUser,registradoEl:ahora,anulado:false,empresa:d.empresa||empresaParaNuevo()};
          creditosCliente=creditosCliente||[];creditosCliente.push(_cr);
          if(typeof guardarCredito==='function')guardarCredito(_cr);
        }
        c.estado='procesado';c.procesadoPor=currentUser;c.procesadoFecha=ahora;
        if(typeof guardarCobroRuta==='function')guardarCobroRuta(c);
      });
      totalDep=Math.round(totalDep*100)/100;
      // UNA entrada de banco por el total (como el pago global: ligada al cliente).
      if(typeof registrarMovimientoBanco==='function'){
        registrarMovimientoBanco({cuentaId:_cta,tipo:'entrada',monto:totalDep,
          concepto:'Cobro '+_rec+' · '+(d0.clienteComercial||d0.clienteNombre||c0.cliente||'')+' · en ruta, '+filas.length+' facturas'+(excesoTot>0.001?' (incluye saldo a favor '+money(excesoTot)+')':''),
          categoria:'cobro',origen:'cobro',origenId:Number(d0.clienteId)||null,referencia:_ref,fecha:_fecha});
      }
      closeMod();_rerenderCobroRuta();
      logAudit('Cobro en ruta procesado (varias facturas)','Recibo '+_rec+' · '+money(totalDep)+' · '+filas.map(x=>docNum(x.d)).join(', ')+(excesoTot>0.001?' · saldo a favor '+money(excesoTot):''));
      toast('✓ Recibo procesado',filas.length+' facturas · depósito '+money(totalDep));
    });
  const _b=$('#m-save'); if(_b)_b.textContent='Procesar '+lista.length+' facturas';
}
window._procesarCobroGrupo=_procesarCobroGrupo;
window._pcgTotal=function(){
  const t=Array.from(document.querySelectorAll('#m-body .pcg-monto')).reduce((s,i)=>s+(Number(i.value)||0),0);
  const el=document.getElementById('pcg-total'); if(el)el.textContent=money(t);
};

// =====================================================================
//  COBRO EN RUTA DE OTRA FACTURA (o de varias con el MISMO recibo/cheque)
// =====================================================================
// Caso: el piloto llega a un cliente y le pagan la factura que lleva Y una
// anterior, con un solo cheque y un solo recibo. Antes solo se podía
// reportar la de la entrega. Acá se registran cobros en ruta de cualquier
// factura pendiente del cliente; si van en el mismo recibo/cheque, cada
// factura queda con su cobro (mismo No. de recibo y cheque) y contabilidad
// los procesa igual que siempre.
//   opts: {clienteId, recibo, modo, cheque, banco, piloto, estado, noBoleta,
//          recibidoPor, recibidoFecha, excluir:[docId], titulo}
function _cobroEnRutaDe(docId){ return (cobrosRuta||[]).filter(c=>c.docId===docId&&c.estado!=='procesado').reduce((s,c)=>s+(Number(c.monto)||0),0); }
function _facturasPendCliente(cid){
  return (documentos||[]).filter(d=>d.clienteId===cid&&d.tipoDoc==='cambiaria'&&d.estado!=='anulada'&&!d.anulado)
    .map(d=>{const s=Math.round((arInfo(d).saldo-_cobroEnRutaDe(d.id))*100)/100;return {d,saldo:s};})
    .filter(x=>x.saldo>0.009)
    .sort((a,b)=>String(a.d.creada||'').localeCompare(String(b.d.creada||'')));
}
let _crmOpts=null;
function openCobroRutaManual(opts){
  _crmOpts=opts||{};
  const o=_crmOpts, esPil=!(canAsignarPiloto()||canRegistrarAbono()||currentRole==='admin');
  const reps=(typeof repartidores==='function'?repartidores():[]).map(u=>u.nombre);
  if(o.piloto&&!reps.includes(o.piloto))reps.unshift(o.piloto);
  const cli=o.clienteId!=null?clientes.find(c=>c.id===o.clienteId):null;
  openMod(o.titulo||'💵 Cobro en ruta de otra factura',`
    <div class="note" style="margin:0 0 12px"><span>Para cuando el cliente paga <b>otra factura</b> (por ejemplo una anterior) además de la entrega, o varias con <b>un solo cheque y un solo recibo</b>. Cada factura queda con su cobro y contabilidad lo procesa como siempre.</span></div>
    ${esPil?'':`<div class="row"><div><label>Piloto que cobró</label><select id="crm-pil">${reps.map(n=>`<option${n===(o.piloto||'')?' selected':''}>${escHtml(n)}</option>`).join('')}</select></div></div>`}
    <div class="row"><div style="position:relative"><label>Cliente</label><input id="crm-cli" autocomplete="off" placeholder="Buscar cliente con facturas pendientes…" value="${cli?escHtml(cli.nombre):''}"></div></div>
    <div id="crm-facts" style="margin-bottom:12px"></div>
    <div class="row"><div><label>Forma de pago</label><select id="crm-modo" onchange="_crmModo()"><option value="efectivo"${o.modo==='cheque'?'':' selected'}>Efectivo</option><option value="cheque"${o.modo==='cheque'?' selected':''}>Cheque</option></select></div>
      <div><label>No. de recibo</label><input id="crm-recibo" value="${escHtml(o.recibo||'')}" placeholder="El mismo del otro cobro, si fue en un solo recibo"></div></div>
    <div class="row" id="crm-cheque-row" style="${o.modo==='cheque'?'':'display:none'}"><div><label>No. de cheque</label><input id="crm-cheque" value="${escHtml(o.cheque||'')}"></div><div><label>Banco</label><input id="crm-banco" value="${escHtml(o.banco||'')}"></div></div>
    <div class="note n-danger" id="crm-err" style="display:none;margin:8px 0 0"><span></span></div>`,
  ()=>_crmGuardar());
  if(cli)_crmPintarFacturas(cli.id);
  else $('#crm-facts').innerHTML='<div style="font-size:12.5px;color:var(--muted)">Elegí el cliente para ver sus facturas pendientes.</div>';
  const _norm=t=>String(t||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
  if(typeof crearAutocomplete==='function')crearAutocomplete('crm-cli',
    q=>{const ql=_norm(q);if(!ql)return [];
      return (typeof deEmpresa==='function'?deEmpresa(clientes):clientes).filter(c=>_norm(c.nombre).includes(ql)||_norm(c.razonSocial).includes(ql)||_norm(c.nit).includes(ql))
        .map(c=>{const p=_facturasPendCliente(c.id);return p.length?{texto:c.nombre,sub:p.length+' factura'+(p.length!==1?'s':'')+' pendiente'+(p.length!==1?'s':'')+' · '+money(p.reduce((s,x)=>s+x.saldo,0)),valor:c.id}:null;})
        .filter(Boolean).slice(0,30);},
    it=>{ $('#crm-cli').value=it.texto; _crmOpts.clienteId=it.valor; _crmPintarFacturas(it.valor); });
}
window.openCobroRutaManual=openCobroRutaManual;
function _crmModo(){ const r=$('#crm-cheque-row'); if(r)r.style.display=$('#crm-modo').value==='cheque'?'':'none'; }
window._crmModo=_crmModo;
function _crmPintarFacturas(cid){
  const box=$('#crm-facts'); if(!box)return;
  const excl=new Set((_crmOpts.excluir||[]).map(Number));
  const ps=_facturasPendCliente(cid).filter(x=>!excl.has(x.d.id));
  if(!ps.length){box.innerHTML='<div class="empty" style="padding:10px">Este cliente no tiene otras facturas pendientes.</div>';return;}
  box.innerHTML=`<label>Facturas que pagó</label>`+ps.map(x=>{const d=x.d,ref=(d.serie&&d.numeroDte)?d.serie+'-'+d.numeroDte:refPed(d);
    return `<label style="display:flex;align-items:center;gap:10px;padding:8px 10px;border:1px solid var(--line);border-radius:8px;margin:6px 0 0;cursor:pointer;font-weight:400">
      <input type="checkbox" class="crm-chk" data-id="${d.id}" style="width:18px;height:18px;margin:0;flex:none" onchange="_crmTotal()">
      <span style="flex:1;min-width:0"><b style="font-size:13px">${escHtml(ref)}</b><span style="display:block;font-size:11.5px;color:var(--muted)">${fdate(d.fechaCertificacion||d.creada)} · total ${money(d.totales.total)} · <b style="color:var(--danger)">pendiente ${money(x.saldo)}</b></span></span>
      <input type="number" step="0.01" min="0" class="crm-monto" data-id="${d.id}" data-max="${x.saldo}" value="${x.saldo.toFixed(2)}" style="width:105px;flex:none" oninput="_crmTotal()" onclick="event.stopPropagation()"></label>`;}).join('')+
    `<div id="crm-total" style="text-align:right;font-size:13px;margin-top:8px"></div>`;
  _crmTotal();
}
function _crmTotal(){
  let t=0,n=0; document.querySelectorAll('.crm-chk').forEach(ch=>{ if(ch.checked){ const m=document.querySelector('.crm-monto[data-id="'+ch.dataset.id+'"]'); t+=Number(m&&m.value)||0; n++; } });
  const el=$('#crm-total'); if(el)el.innerHTML=n?`Se registran <b>${n}</b> cobro${n!==1?'s':''} por <b>${money(t)}</b>`:'<span style="color:var(--muted)">Marcá las facturas que pagó</span>';
}
window._crmTotal=_crmTotal;
async function _crmGuardar(){
  const o=_crmOpts||{}, err=$('#crm-err'), fallo=t=>{err.style.display='flex';err.querySelector('span').textContent=t;};
  const sel=[...document.querySelectorAll('.crm-chk')].filter(c=>c.checked);
  if(!sel.length)return fallo('Marcá al menos una factura.');
  const modo=$('#crm-modo').value, recibo=($('#crm-recibo').value||'').trim();
  if(!recibo)return fallo('Ingresá el No. de recibo.');
  const cheque=modo==='cheque'?($('#crm-cheque').value||'').trim():'', banco=modo==='cheque'?($('#crm-banco').value||'').trim():'';
  if(modo==='cheque'&&!cheque)return fallo('Ingresá el número de cheque.');
  const piloto=$('#crm-pil')?$('#crm-pil').value:(o.piloto||currentUser);
  const lineas=[];
  for(const ch of sel){
    const id=Number(ch.dataset.id), inp=document.querySelector('.crm-monto[data-id="'+id+'"]');
    const m=Math.round((Number(inp&&inp.value)||0)*100)/100, max=Number(inp&&inp.dataset.max)||0;
    const d=documentos.find(x=>x.id===id); if(!d)continue;
    if(!(m>0))return fallo('Poné el monto de '+((d.serie&&d.numeroDte)?d.serie+'-'+d.numeroDte:refPed(d))+'.');
    if(m>max+0.009)return fallo('El monto de '+((d.serie&&d.numeroDte)?d.serie+'-'+d.numeroDte:refPed(d))+' es mayor que lo pendiente ('+money(max)+').');
    lineas.push({d,m});
  }
  const fecha=new Date().toISOString(), est=o.estado||'cobrado';
  lineas.forEach(({d,m})=>{
    const c={id:cobroRutaN++,docId:d.id,docNum:(d.serie&&d.numeroDte)?d.serie+'-'+d.numeroDte:refPed(d),cliente:d.clienteComercial||d.clienteNombre,
      monto:m,modo,noBoleta:o.noBoleta||'',noRecibo:recibo,cheque,banco,piloto,fecha,estado:est,
      recibidoPor:est==='recibido'?(o.recibidoPor||currentUser):null,recibidoFecha:est==='recibido'?(o.recibidoFecha||fecha):null,
      empresa:d.empresa||empresaParaNuevo(),_nuevo:true};
    cobrosRuta.push(c);
    if(typeof guardarCobroRuta==='function')guardarCobroRuta(c);
    logAudit('Cobro en ruta agregado (otra factura)',c.docNum+' · '+c.cliente+' · '+money(m)+' · recibo '+recibo+(cheque?' · cheque '+cheque:'')+' · piloto '+piloto+(currentUser!==piloto?' · registró '+currentUser:''));
  });
  closeMod();
  toast('✓ Cobro registrado',lineas.length+' factura'+(lineas.length!==1?'s':'')+' · recibo '+recibo+' · '+money(lineas.reduce((s,x)=>s+x.m,0)));
  const v=(document.querySelector('.view.active')||{}).id||'';
  if(v==='v-misentregas'&&typeof renderMisEntregas==='function')renderMisEntregas();
  else if(typeof _rerenderCobroRuta==='function')_rerenderCobroRuta();
}
// Desde un cobro existente: otra factura en el MISMO recibo/cheque.
function cobroOtraFacturaDe(cobroId){
  const c=(cobrosRuta||[]).find(x=>x.id===cobroId); if(!c)return;
  const d=documentos.find(x=>x.id===c.docId);
  openCobroRutaManual({clienteId:d?d.clienteId:null,recibo:c.noRecibo,modo:c.modo,cheque:c.cheque,banco:c.banco,piloto:c.piloto,
    estado:c.estado==='procesado'?'recibido':c.estado,noBoleta:c.noBoleta,recibidoPor:c.recibidoPor,recibidoFecha:c.recibidoFecha,
    excluir:[c.docId],titulo:'➕ Otra factura en el recibo '+(c.noRecibo||'')});
}
window.cobroOtraFacturaDe=cobroOtraFacturaDe;

function asignarDespacho(id){
  if(!canAsignarPiloto()){toast('Sin permiso','Solo Logística puede asignar entregas',true);return;}
  const d=documentos.find(x=>x.id===id);if(!d)return;
  const docNum=d.serie?d.serie+'-'+d.numeroDte:'PED-'+padn(d.numero);
  openMod('Asignar entrega · '+docNum,`
    <p style="font-size:12.5px;color:var(--muted);margin-bottom:14px">${d.clienteComercial||d.clienteNombre} · ${money(d.totales.total)}<br><span style="font-size:11.5px">📍 ${dirEntrega(d)}</span></p>
    <div class="row"><div><label>Repartidor</label><select id="dsp-piloto">${_optRepartidores(d.pilotoId)}</select></div>
      <div><label>Orden en la ruta</label><input id="dsp-orden" type="number" min="1" value="${d.ordenRuta||''}" placeholder="1, 2, 3…"></div></div>
    <div class="row"><div><label>Fecha de entrega</label><input id="dsp-fecha" type="date" value="${_fechaProg(d)||fechaHoyGT()}" style="max-width:190px"></div></div>
    <div class="row"><div><label>Nota para el repartidor <span style="color:var(--muted);font-weight:400">(opcional · sale en rojo)</span></label><input id="dsp-nota" value="${escHtml(d.notaEntrega||'')}" placeholder="Ej. cobrar cheque · entregar en bodega trasera"></div></div>
    <div class="note n-ok" style="margin-bottom:0"><svg viewBox="0 0 24 24"><path d="M12 16v-4M12 8h.01"/><circle cx="12" cy="12" r="10"/></svg><span>El piloto verá este documento en "Mis entregas". El número de ruta define el orden de visita.</span></div>`,
    ()=>{
      const pid=$('#dsp-piloto').value?Number($('#dsp-piloto').value):null;
      if(!pid){toast('Seleccioná un piloto',null,true);return;}
      const _desp=_asignarPilotoDoc(d,pid);
      d.ordenRuta=$('#dsp-orden').value?Number($('#dsp-orden').value):null;
      d.fechaEntrega=$('#dsp-fecha').value||null; d.notaEntrega=($('#dsp-nota').value||'').trim();
      const pil=pilotos.find(p=>p.id===pid);
      if(_desp)setTimeout(()=>toast('↩ Vuelve a preparar',(pil?.nombre||'El nuevo piloto')+' la tiene que preparar y cargar de nuevo'),1200);
      logAudit('Entrega asignada',docNum+' · '+(d.clienteComercial||d.clienteNombre)+' · Piloto: '+(pil?.nombre||'—')+(d.ordenRuta?' · Ruta #'+d.ordenRuta:''));
      closeMod();renderDespachos();
      toast('✓ Entrega asignada',(pil?.nombre||'')+(d.ordenRuta?' · ruta #'+d.ordenRuta:''));
      if(typeof guardarDocumento==='function')guardarDocumento(d);
    });
}
window.asignarDespacho=asignarDespacho;

// ---- Vista del Piloto ----
// "Mis entregas" muestra la ruta PROPIA (sin selector) al piloto y al
// personal de apoyo que reparte. Admin/logística (los que asignan) ven un
// selector para revisar la ruta de cualquiera; si además reparten, arranca
// en la suya.
function _misEntregasPropia(){ return esPiloto() || (soyRepartidor() && !canAsignarPiloto()); }
function _pidMisEntregas(){
  if(_misEntregasPropia())return miPilotoId();
  if(_verPilotoId===''&&soyRepartidor()&&miPilotoId()!=null)_verPilotoId=String(miPilotoId());
  return _verPilotoId!==''?Number(_verPilotoId):null;
}
// Qué piloto se está viendo: el propio si es piloto; el elegido en el selector si es admin/supervisor.
let _verPilotoId='';
function pilSelVer(v){ _verPilotoId=v; renderMisEntregas(); }
window.pilSelVer=pilSelVer;
function renderMisEntregas(){
  const esPil=_misEntregasPropia(); // ruta propia (piloto o personal de apoyo)
  // Selector de piloto SOLO para quien no es piloto (admin/supervisor)
  const sel=document.getElementById('pil-selector');
  if(sel){
    if(esPil){ sel.innerHTML=''; }
    else{
      const ops=(pilotos||[]).filter(p=>p.activo!==false).map(p=>`<option value="${p.id}" ${String(_verPilotoId)===String(p.id)?'selected':''}>${p.nombre}</option>`).join('');
      sel.innerHTML=`<div class="panel" style="margin-bottom:14px"><div class="panel-body" style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">
        <span style="font-size:13px;color:var(--muted)">Ver la ruta de:</span>
        <select onchange="pilSelVer(this.value)" style="max-width:240px"><option value="">— Elegí un piloto —</option>${ops}</select>
      </div></div>`;
    }
  }
  const pid=_pidMisEntregas();
  // Piloto sin usuario ligado: no mostrarle nada ajeno.
  if(esPil&&pid==null){
    $('#pil-kpis').innerHTML='';
    if(document.getElementById('pil-mapa-wrap'))document.getElementById('pil-mapa-wrap').innerHTML='';
    $('#pil-lista').innerHTML=`<div class="panel"><div class="panel-body"><div class="empty">Tu usuario todavía no está ligado a un piloto. Pedile al administrador que lo configure en Usuarios para ver tus entregas.</div></div></div>`;
    return;
  }
  // Admin/supervisor que todavía no eligió piloto.
  if(!esPil&&pid==null){
    $('#pil-kpis').innerHTML='';
    if(document.getElementById('pil-mapa-wrap'))document.getElementById('pil-mapa-wrap').innerHTML='';
    $('#pil-lista').innerHTML=`<div class="panel"><div class="panel-body"><div class="empty">Elegí un piloto arriba para ver su ruta del día.</div></div></div>`;
    return;
  }
  // Ver las entregas de OTRO día (historial): sólo lectura.
  if(_meDia){
    if(document.getElementById('pil-mapa-wrap'))document.getElementById('pil-mapa-wrap').innerHTML='';
    const h=_meHistorial(pid);
    $('#pil-kpis').innerHTML='';
    $('#pil-lista').innerHTML=_meBarHTML()+h;
    return;
  }
  // Lo pendiente + lo entregado HOY. Las entregadas de días anteriores ya no
  // se listan: con todas las facturas yendo a despacho, la ruta se llenaría
  // de tarjetas viejas en pocos días (se ven con "Entregas de otro día").
  const _hoyME=fechaHoyGT();
  // Lo programado para otro día no aparece hasta que llegue su día (lo
  // atrasado sí, marcado en rojo, para que no se pierda).
  const mias=docsDespachables().filter(d=>String(d.pilotoId)===String(pid)&&(estadoEntrega(d)!=='entregado'?_delDia(d):fechaLocalDe(d.entregaInfo?.fecha)===_hoyME));
  const misParadas=(typeof paradasRuta!=='undefined'?paradasRuta:[]).filter(p=>String(p.pilotoId||'')===String(pid)&&!p.hecha&&_delDia(p));
  // Paradas COMPLETADAS hoy: se quedan en la lista (con ✓), igual que las
  // entregas hechas. Antes desaparecían y parecía que se habían borrado.
  const misParadasHechas=(typeof paradasRuta!=='undefined'?paradasRuta:[]).filter(p=>String(p.pilotoId||'')===String(pid)&&p.hecha&&!(p.hechaInfo&&p.hechaInfo.noHecha)&&fechaLocalDe(p.hechaFecha)===_hoyME);
  // KPIs del piloto
  const pendientes=mias.filter(d=>estadoEntrega(d)!=='entregado').length;
  const enRuta=mias.filter(d=>estadoEntrega(d)==='ruta').length;
  const entregadas=mias.filter(d=>estadoEntrega(d)==='entregado').length;
  const k=[
    {ic:'i-warn',svg:'<rect x="1" y="3" width="15" height="13"/><path d="M16 8h4l3 3v5h-7V8z"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/>',lbl:'Por entregar',val:pendientes,sub:esPil?'asignadas a mí':'asignadas'},
    {ic:'i-blue',svg:'<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',lbl:'En ruta',val:enRuta,sub:'cargadas'},
    {ic:'i-green',svg:'<path d="M9 12l2 2 4-4"/><circle cx="12" cy="12" r="10"/>',lbl:'Entregadas hoy',val:entregadas,sub:'completadas'},
  ];
  $('#pil-kpis').innerHTML=k.map(x=>`<div class="kpi"><div class="ic ${x.ic}"><svg viewBox="0 0 24 24" stroke="currentColor">${x.svg}</svg></div><div class="k-lbl">${x.lbl}</div><div class="k-val num">${x.val}</div><div class="k-sub">${x.sub}</div></div>`).join('');
  // Ordenar por ruta
  mias.sort((a,b)=>{const ra=a.ordenRuta??999,rb=b.ordenRuta??999;return ra-rb;});
  // Documentos del MISMO cliente van juntos (detrás del primero de ese
  // cliente), para entregarlos en una sola pasada / una sola firma.
  {const _pri={};mias.forEach((d,i)=>{if(d.clienteId!=null&&_pri[d.clienteId]==null)_pri[d.clienteId]=i;});
   const _pos=new Map(mias.map((d,i)=>[d,i]));
   mias.sort((a,b)=>{const ga=a.clienteId!=null?_pri[a.clienteId]:_pos.get(a),gb=b.clienteId!=null?_pri[b.clienteId]:_pos.get(b);return ga-gb||_pos.get(a)-_pos.get(b);});}
  // Cuántos documentos pendientes / en ruta tiene cada cliente
  const _nPend={},_nRuta={};
  mias.forEach(d=>{if(d.clienteId==null)return;const e=estadoEntrega(d);if(e!=='entregado')_nPend[d.clienteId]=(_nPend[d.clienteId]||0)+1;if(e==='ruta'&&_delDia(d))_nRuta[d.clienteId]=(_nRuta[d.clienteId]||0)+1;});
  const _riskPil=_riesgosHora(mias);
  _pilRenderMapa(mias,misParadas);
  const docNum=d=>d.serie?d.serie+'-'+d.numeroDte:refPed(d); // NP-/NE-/PED-
  const tipoCorto={cambiaria:'Factura',envio:'Nota de envío',prestamo:'Nota de préstamo'};
  if(!mias.length&&!misParadas.length&&!misParadasHechas.length){
    // Aunque no queden entregas, el corte del día sigue: ahí se anota la boleta.
    $('#pil-lista').innerHTML=_meBarHTML()+cuadreDeudaAvisoHTML(pid,esPil)+`<div class="panel"><div class="panel-body"><div class="empty">${esPil?'No tenés entregas asignadas en este momento.':'Este piloto no tiene entregas asignadas.'}</div></div></div>`+corteCajaHTML(mias,pid,esPil);
    return;
  }
  // Lista unificada: entregas + paradas manuales, ordenadas por nº de ruta.
  const combinada=[
    ...mias.map((d,i)=>({ord:mias[0]&&d.clienteId!=null?(mias.find(x=>x.clienteId===d.clienteId).ordenRuta??999):(d.ordenRuta??999),sub:i,tipo:'e',d})),
    ...misParadas.map(p=>({ord:p.ordenRuta??999,tipo:'p',p})),
    ...misParadasHechas.map(p=>({ord:p.ordenRuta??999,tipo:'p',p}))
  ].sort((a,b)=>a.ord-b.ord||(a.tipo===b.tipo&&a.tipo==='e'?a.sub-b.sub:0));
  const nNav=mias.filter(d=>estadoEntrega(d)!=='entregado').length+misParadas.length;
  // Tarjeta de una PARADA manual.
  // La parada se ve IGUAL que una entrega: misma tarjeta, mismo número,
  // misma etiqueta de estado y mismos botones. Donde la entrega dice
  // "Factura · Q…", la parada dice "Parada · <motivo>".
  const paradaCard=p=>{
    if(p.hecha&&!(p.hechaInfo&&p.hechaInfo.noHecha)){
      const hi=p.hechaInfo||{};
      const t=fdatehora(p.hechaFecha), hh=fechaLocalDe(p.hechaFecha)===fechaHoyGT()?'hoy '+t.slice(11):t;
      return `<div class="ent-card ent-hecha">
        <div class="ent-top">${p.ordenRuta!=null?`<span class="ent-num">${p.ordenRuta}</span>`:''}<div class="ent-nombre">${escHtml(p.titulo)}</div></div>
        <div class="ent-meta"><span class="badge b-ok">Completada</span><span>Parada · <b>${escHtml(p.motivo||'Otro')}</b></span></div>
        <div class="ent-dir">📍 ${escHtml(p.direccion||'—')}</div>
        ${hi.resultado?`<div class="ent-items">${escHtml(hi.resultado)}</div>`:''}
        <div class="ent-acts"><span class="badge b-ok">✓ ${hi.atendio?'Atendió '+escHtml(hi.atendio):'Hecha'} · 🕐 ${escHtml(hh)}</span></div>
      </div>`;
    }
    const eta=p.eta?`<span style="font-size:11px;color:var(--muted)">🕐 llega ~${escHtml(p.eta)}</span>`:'';
    const hora=p.horaLimite?`<span style="display:inline-flex;align-items:center;gap:3px;font-size:11px;font-weight:700;color:var(--warn)">⏰ antes de ${escHtml(p.horaLimite)}</span>`:'';
    const fallo=p.hechaInfo&&p.hechaInfo.noHecha;
    const [en,ec]=fallo?['No se pudo hacer','b-danger']:ESTADO_ENTREGA.asignado;
    return `<div class="ent-card${_diasAtrasada(p)?' ent-atrasada':''}">
      <div class="ent-top">
        ${p.ordenRuta!=null?`<span class="ent-num">${p.ordenRuta}</span>`:''}
        <div class="ent-nombre">${escHtml(p.titulo)}</div>
      </div>
      <div class="ent-meta"><span class="badge ${ec}">${en}</span><span>Parada · <b>${escHtml(p.motivo||'Otro')}</b></span></div>
      <div class="ent-dir">📍 ${escHtml(p.direccion||'—')}</div>
      ${_navBtnsHTML({t:'p',o:p})}
      ${paradaNoHechaTxt(p)}
      ${(hora||eta)?`<div class="ent-linea">${hora}${eta}</div>`:''}
      ${_diasAtrasada(p)?fechaProgHTML(p,false):''}${notaRojaHTML(p.nota)}
      <div class="ent-acts"><button class="btn btn-primary btn-sm" onclick="paradaHecha(${p.id})">✓ Completar</button><button class="btn btn-ghost btn-sm" style="color:var(--danger)" onclick="paradaNoHecha(${p.id})">✕ No se pudo hacer</button></div>
    </div>`;
  };
  $('#pil-lista').innerHTML=_meBarHTML()+cuadreDeudaAvisoHTML(pid,esPil)+`<div class="panel"><div class="panel-head"><h3>Mi ruta de hoy${vehiculoDe(pid)?` <span class="badge b-info" style="font-size:11px;vertical-align:middle">🚐 ${escHtml(vehiculoDe(pid))}</span>`:''}</h3><div style="display:flex;align-items:center;gap:10px;margin-left:auto"><span style="font-size:12px;color:var(--muted)">${combinada.length} parada${combinada.length!==1?'s':''} · ordenadas por ruta</span>${nNav?`<button class="btn btn-primary btn-sm" onclick="abrirRutaMisEntregas()" title="Abrir toda la ruta en Google Maps para navegar">🗺️ Navegar mi ruta</button>`:''}<button class="btn btn-ghost btn-sm" onclick="openCobroRutaManual({piloto:currentUser})" title="Un cliente te pagó una factura que no venía en tu ruta (por ejemplo una anterior)">💵 Cobré otra factura</button></div></div><div class="panel-body" style="display:flex;flex-direction:column;gap:11px">`+
    combinada.map(it=>{
      if(it.tipo==='p')return paradaCard(it.p);
      const d=it.d;
      const est=estadoEntrega(d);const [en,ec]=ESTADO_ENTREGA[est];
      const cli=clientes.find(c=>c.id===d.clienteId);
      const tel=cli?.contactoCompras?.telefono||cli?.contactoPagos?.telefono||'';
      // Si ya hubo entregas parciales, solo lo que FALTA entregar.
      const items=(typeof _parcialesDe==='function'&&_parcialesDe(d).length&&est!=='entregado')
        ? 'Faltan: '+_faltanTxt(d)
        : d.items.map(it=>`${it.cantidad}× ${it.nombre}`).join(', ');
      let btn='';
      if(est==='asignado'){const _dn=_prepPacked(d),_tt=_prepTotal(d);btn=`<button class="btn btn-primary btn-sm" onclick="abrirPreparacion(${d.id})">📦 Preparar${_tt?` (${_dn}/${_tt})`:''}</button>`;}
      else if(est==='preparado')btn=`<button class="btn btn-primary btn-sm" onclick="marcarEnRuta(${d.id})">📦 Cargado, voy en ruta</button>`;
      else if(est==='ruta'){const _ng=_nRuta[d.clienteId]||0;btn=_ng>=2
        ? `<button class="btn btn-primary btn-sm" onclick="marcarEntregadoGrupo(${d.clienteId})">✓ Entregar las ${_ng} juntas</button> <button class="btn btn-ghost btn-sm" onclick="marcarEntregado(${d.id})">Solo esta</button> <button class="btn btn-ghost btn-sm" style="color:var(--danger)" onclick="noEntregado(${d.id})">✕ No se pudo entregar</button>`
        : `<button class="btn btn-primary btn-sm" onclick="marcarEntregado(${d.id})">✓ Marcar entregado</button> <button class="btn btn-ghost btn-sm" style="color:var(--danger)" onclick="noEntregado(${d.id})">✕ No se pudo entregar</button>`;}
      else if(est==='entregado'){
        const _h=horaEntregaTxt(d);
        btn=`<span class="badge b-ok">✓ Entregado a ${escHtml(d.entregaInfo?.recibe||'—')}${_h?' · 🕐 '+_h:''}</span>`;
        // ¿Le pagaron también otra factura con el mismo recibo/cheque?
        const _cb=(cobrosRuta||[]).find(c=>c.docId===d.id&&c.estado!=='procesado');
        if(_cb)btn+=`<button class="btn btn-ghost btn-sm" onclick="cobroOtraFacturaDe(${_cb.id})" title="El cliente pagó otra factura con este mismo recibo/cheque">➕ Otra factura en este recibo</button>`;
        if(typeof entregaNoCorregible==='function'&&!entregaNoCorregible(d))btn+=`<button class="btn btn-ghost btn-sm" onclick="corregirEntrega(${d.id})" title="Corregir un dato que pusiste mal (quién recibió, forma de pago, recibo…)">✏️ Corregir</button>`;
        if(d.entregaInfo&&Array.isArray(d.entregaInfo.correcciones)&&d.entregaInfo.correcciones.length)btn+=`<span class="badge b-warn" title="${escHtml(correccionesTxt(d.entregaInfo))}">✏️ Corregida</span>`;
      }
      // Tarjeta pensada para el celular: el nombre del cliente arriba a todo
      // el ancho; estado y documento abajo; botones (incluido Ver doc) al pie.
      return `<div class="ent-card${est==='entregado'?' ent-hecha':''}${est!=='entregado'&&_diasAtrasada(d)?' ent-atrasada':''}">
        <div class="ent-top">
          ${d.ordenRuta!=null?`<span class="ent-num">${d.ordenRuta}</span>`:''}
          <div class="ent-nombre">${escHtml(d.clienteComercial||d.clienteNombre||'')}</div>
        </div>
        <div class="ent-meta"><span class="badge ${ec}">${en}</span><span>${docNum(d)} · ${tipoCorto[d.tipoDoc]} · <b>${money(d.totales.total)}</b></span>${est!=='entregado'&&(_nPend[d.clienteId]||0)>=2?`<span class="badge b-info" title="Este cliente tiene varios documentos en la ruta">🔗 ${_nPend[d.clienteId]} de este cliente</span>`:''}</div>
        <div class="ent-dir">📍 ${escHtml(dirEntrega(d))}</div>
        ${est!=='entregado'&&_diasAtrasada(d)?fechaProgHTML(d,false):''}${notaRojaHTML(d.notaEntrega)}
        ${est!=='entregado'?_navBtnsHTML({t:'d',o:d}):''}
        ${typeof noEntregadoTxt==='function'?noEntregadoTxt(d):''}
        ${typeof parcialTxt==='function'?parcialTxt(d):''}
        ${(()=>{const b=_horaBadge(d,_riskPil),e=_etaBadge(d);return (b||e)?`<div class="ent-linea">${b}${e}</div>`:'';})()}
        ${tel?`<div class="ent-linea"><a href="tel:${tel}" style="color:var(--blue);text-decoration:none;font-size:13px">☎ ${tel}</a></div>`:''}
        <div class="ent-items">${escHtml(items)}</div>
        ${cli&&(cli.lat==null||cli.lng==null)&&est!=='entregado'?`<div class="ent-ubic"><button class="btn btn-ghost btn-sm" onclick="_entGuardarUbic(${cli.id})" title="Estando en el cliente, guarda tu ubicación GPS como la del cliente">📍 Guardar ubicación del cliente</button><span>sin ubicación en el mapa</span></div>`:''}
        <div class="ent-acts">${btn}<button class="btn btn-ghost btn-sm" onclick="verDoc(${d.id})">Ver doc</button><button class="btn btn-ghost btn-sm" style="color:#128C7E" onclick="_meCompartir(${d.id})" title="Mandar el documento por WhatsApp">📤 Compartir</button></div>
      </div>`;
    }).join('')+`</div></div>`+corteCajaHTML(mias,pid,esPil);
}
// ── Mis entregas: ver otro día (historial) y compartir el documento ──
let _meDia=null; // null = la ruta de hoy; 'AAAA-MM-DD' = lo entregado ese día
function _meBarHTML(){
  const hoy=fechaHoyGT();
  return `<div class="me-bar"><span>Ver:</span>
    <select onchange="_meModo(this.value)"><option value="">🚚 Mi ruta de hoy</option><option value="dia"${_meDia?' selected':''}>📅 Entregas de otro día…</option></select>
    ${_meDia?`<input type="date" max="${hoy}" value="${_meDia}" onchange="_meDia=this.value||null;renderMisEntregas()">`:''}</div>`;
}
window._meModo=function(v){
  if(v==='dia'){const d=new Date(fechaHoyGT()+'T12:00:00');d.setDate(d.getDate()-1);_meDia=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
  else _meDia=null;
  renderMisEntregas();
};
// Lo que este repartidor entregó / completó ese día (sólo lectura).
function _meHistorial(pid){
  const dia=_meDia;
  const docNum=d=>d.serie?d.serie+'-'+d.numeroDte:refPed(d);
  const tipoCorto={cambiaria:'Factura',envio:'Nota de envío',prestamo:'Nota de préstamo'};
  const hora=f=>{const t=fdatehora(f);return t&&t!=='—'?t.slice(11):'';};
  const docs=docsDespachables().filter(d=>String(d.pilotoId)===String(pid)&&estadoEntrega(d)==='entregado'&&fechaLocalDe(d.entregaInfo&&d.entregaInfo.fecha)===dia)
    .sort((a,b)=>String(a.entregaInfo.fecha).localeCompare(String(b.entregaInfo.fecha)));
  const pars=(typeof paradasRuta!=='undefined'?paradasRuta:[]).filter(p=>String(p.pilotoId||'')===String(pid)&&p.hecha&&!(p.hechaInfo&&p.hechaInfo.noHecha)&&fechaLocalDe(p.hechaFecha)===dia)
    .sort((a,b)=>String(a.hechaFecha).localeCompare(String(b.hechaFecha)));
  const tot=docs.reduce((s,d)=>s+((d.totales&&d.totales.total)||0),0);
  const cards=[
    ...docs.map(d=>({t:d.entregaInfo.fecha,html:`<div class="ent-card ent-hecha">
      <div class="ent-top"><div class="ent-nombre">${escHtml(d.clienteComercial||d.clienteNombre||'')}</div></div>
      <div class="ent-meta"><span class="badge b-ok">✓ Entregado · 🕐 ${hora(d.entregaInfo.fecha)}</span><span>${docNum(d)} · ${tipoCorto[d.tipoDoc]||''} · <b>${money(d.totales.total)}</b></span></div>
      ${d.entregaInfo.recibe?`<div class="ent-linea" style="font-size:13px">Recibió: <b>${escHtml(d.entregaInfo.recibe)}</b></div>`:''}
      <div class="ent-dir">📍 ${escHtml(dirEntrega(d))}</div>
      <div class="ent-acts"><button class="btn btn-ghost btn-sm" onclick="verDoc(${d.id})">Ver doc</button><button class="btn btn-ghost btn-sm" style="color:#128C7E" onclick="_meCompartir(${d.id})">📤 Compartir</button></div>
    </div>`})),
    ...pars.map(p=>({t:p.hechaFecha,html:`<div class="ent-card ent-hecha">
      <div class="ent-top"><div class="ent-nombre">${escHtml(p.titulo||'')}</div></div>
      <div class="ent-meta"><span class="badge b-ok">✓ Parada completada · 🕐 ${hora(p.hechaFecha)}</span><span>${escHtml(p.motivo||'Otro')}</span></div>
      ${(p.hechaInfo&&(p.hechaInfo.resultado||p.hechaInfo.atendio))?`<div class="ent-linea" style="font-size:13px">${escHtml([p.hechaInfo.resultado,p.hechaInfo.atendio?'Atendió '+p.hechaInfo.atendio:''].filter(Boolean).join(' · '))}</div>`:''}
      <div class="ent-dir">📍 ${escHtml(p.direccion||'—')}</div>
    </div>`}))
  ].sort((a,b)=>String(a.t).localeCompare(String(b.t)));
  return `<div class="panel"><div class="panel-head"><h3>Entregas del ${fdate(dia+'T12:00:00')}</h3><span style="font-size:12px;color:var(--muted)">${docs.length} entrega${docs.length!==1?'s':''}${pars.length?' + '+pars.length+' parada'+(pars.length!==1?'s':''):''} · ${money(tot)}</span></div>
    <div class="panel-body">${cards.length?`<div class="ent-lista">${cards.map(c=>c.html).join('')}</div>`:'<div class="empty">Ese día no hay entregas registradas.</div>'}</div></div>`;
}
// Compartir por WhatsApp desde la tarjeta: abre el documento y la ventana de compartir.
async function _meCompartir(id){
  if(typeof verDoc!=='function'||typeof compartirWhatsApp!=='function')return;
  await verDoc(id);
  compartirWhatsApp(id);
}
window._meCompartir=_meCompartir;
window.renderMisEntregas=renderMisEntregas;
// ---- Guardar la ubicación del cliente desde la entrega (GPS del repartidor) ----
// Para clientes sin pin en el mapa: el repartidor, parado en el cliente, toma
// su ubicación GPS y se guarda como la del cliente (lat/lng). Si el cliente
// tampoco tiene dirección escrita, se intenta llenar con la de Google.
function _entGuardarUbic(cliId){
  const c=clientes.find(x=>x.id===cliId); if(!c)return;
  if(!navigator.geolocation){toast('Sin GPS','Este dispositivo no permite ubicación',true);return;}
  toast('📍 Obteniendo ubicación…','Permití el acceso si te lo pide el navegador');
  navigator.geolocation.getCurrentPosition(pos=>{
    const lat=Math.round(pos.coords.latitude*1e6)/1e6, lng=Math.round(pos.coords.longitude*1e6)/1e6;
    const prec=Math.round(pos.coords.accuracy||0);
    const aviso=prec>100?`<div class="note n-danger" style="margin:10px 0 0"><span>La precisión es baja (±${prec} m). Si podés, salí a un lugar abierto y volvé a intentar.</span></div>`:'';
    openMod('📍 Guardar ubicación del cliente',`
      <p style="font-size:13.5px;margin-bottom:6px">¿Estás en <b>${escHtml(c.nombre||'')}</b>? Se va a guardar tu ubicación actual como la del cliente.</p>
      <p style="font-size:12.5px;color:var(--muted)">${lat}, ${lng}${prec?` · precisión ±${prec} m`:''} · <a href="https://www.google.com/maps?q=${lat},${lng}" target="_blank" rel="noopener">ver en el mapa</a></p>${aviso}`,
      async ()=>{
        c.lat=lat; c.lng=lng;
        if(!c.direccion||String(c.direccion).trim().toLowerCase()==='ciudad'){
          const dir=await _dirDeCoordenadas(lat,lng);
          if(dir)c.direccion=dir;
        }
        const ok=await (typeof guardarCliente==='function'?guardarCliente(c):Promise.resolve());
        if(ok===false){toast('No se pudo guardar','Intentá de nuevo',true);return;}
        logAudit('Ubicación de cliente (desde entrega)',(c.nombre||'#'+c.id)+' · '+lat+', '+lng+(prec?' · ±'+prec+' m':''));
        closeMod();
        toast('✓ Ubicación guardada',c.nombre+' ya sale en el mapa y la navegación');
        if(typeof renderMisEntregas==='function')renderMisEntregas();
      });
  },err=>{
    toast('No se pudo obtener la ubicación',err&&err.code===1?'Diste que no al permiso de ubicación':(err&&err.message)||'Intentá de nuevo',true);
  },{enableHighAccuracy:true,timeout:15000,maximumAge:0});
}
window._entGuardarUbic=_entGuardarUbic;
// Dirección escrita a partir de coordenadas (Google, mejor esfuerzo) o null.
async function _dirDeCoordenadas(lat,lng){
  return null; // Sin Google (cobra): se guarda el punto exacto, no la dirección escrita.
  try{
    if(typeof _cargarGoogleMaps!=='function'||(typeof _gmapsAuthFail!=='undefined'&&_gmapsAuthFail))return null;
    const gm=await _cargarGoogleMaps(); if(!gm||!gm.Geocoder)return null;
    const g=new gm.Geocoder();
    const r=await new Promise(ok=>g.geocode({location:{lat,lng}},(x,st)=>ok(st==='OK'&&x&&x[0]?x[0]:null)));
    return r?r.formatted_address.replace(/, Guatemala$/,''):null;
  }catch(e){return null;}
}
// ---- Mapa de la ruta del piloto (colapsable, mobile-friendly) ----
let _pilMapaAbierto=false;
function _pilToggleMapa(){_pilMapaAbierto=!_pilMapaAbierto;renderMisEntregas();}
window._pilToggleMapa=_pilToggleMapa;
function _pilRenderMapa(mias,paradas){
  const wrap=document.getElementById('pil-mapa-wrap'); if(!wrap)return;
  // Quitado a pedido de Juanjo (15-12-2026): el mapa dentro de Mis entregas no
  // se usaba; queda solo "Navegar mi ruta" (abre Google Maps con la ruta).
  // El código de abajo se conserva por si se quiere volver a encender.
  wrap.innerHTML=''; if(!window._pilMapaActivo)return;
  const dLoc=(mias||[]).filter(d=>{const c=clientes.find(x=>x.id===d.clienteId);return c&&c.lat!=null&&c.lng!=null&&estadoEntrega(d)!=='entregado';})
    .map(d=>{const c=clientes.find(x=>x.id===d.clienteId);return {lat:Number(c.lat),lng:Number(c.lng),n:d.ordenRuta,nombre:d.clienteComercial||d.clienteNombre,parada:false};});
  const pLoc=(paradas||[]).filter(p=>p.lat!=null&&p.lng!=null).map(p=>({lat:Number(p.lat),lng:Number(p.lng),n:p.ordenRuta,nombre:'📌 '+(p.motivo?p.motivo+' · ':'')+p.titulo,parada:true}));
  const pts=[...dLoc,...pLoc].sort((a,b)=>(a.n??999)-(b.n??999));
  if(!pts.length){wrap.innerHTML='';return;}
  wrap.innerHTML=`<div class="panel" style="margin-bottom:14px"><div class="panel-head"><h3>Mapa de la ruta</h3><button class="btn btn-ghost btn-sm" style="margin-left:auto" onclick="_pilToggleMapa()">${_pilMapaAbierto?'Ocultar mapa':'🗺️ Ver mapa ('+pts.length+')'}</button></div>${_pilMapaAbierto?'<div id="pil-mapa" style="height:46vh;min-height:280px;border-top:1px solid var(--line);background:#eef1ea"></div>':''}</div>`;
  if(_pilMapaAbierto)setTimeout(()=>_pilInitMapa(pts),0);
}
async function _pilInitMapa(pts){
  const cont=document.getElementById('pil-mapa'); if(!cont||!pts||!pts.length)return;
  try{
    // Mapa de Google: tiene 10,000 cargas gratis al mes y sólo se carga al
    // tocar "Ver mapa", así que en la práctica no cobra (Juanjo prefiere este;
    // 27-11-2026). Si Google no carga, cae a OpenStreetMap.
    if(typeof GOOGLE_MAPS_KEY!=='undefined'&&GOOGLE_MAPS_KEY&&typeof _cargarGoogleMaps==='function'&&!(typeof _gmapsAuthFail!=='undefined'&&_gmapsAuthFail)){
      const gm=await _cargarGoogleMaps(); if(!document.getElementById('pil-mapa'))return;
      const map=new gm.Map(cont,{center:{lat:pts[0].lat,lng:pts[0].lng},zoom:12,mapTypeControl:false,streetViewControl:false});
      const bounds=new gm.LatLngBounds();
      pts.forEach(p=>{new gm.Marker({position:{lat:p.lat,lng:p.lng},map,title:(p.n!=null?p.n+'. ':'')+p.nombre,label:p.n!=null?{text:String(p.n),color:'#fff',fontSize:'11px',fontWeight:'700'}:undefined});bounds.extend({lat:p.lat,lng:p.lng});});
      if(pts.length>1)new gm.Polyline({path:pts.map(p=>({lat:p.lat,lng:p.lng})),map,strokeColor:'#2e7d32',strokeOpacity:.85,strokeWeight:3});
      map.fitBounds(bounds); gm.event.addListenerOnce(map,'idle',()=>{if(map.getZoom()>16)map.setZoom(16);});
      return;
    }
    const L=await _cargarLeaflet(); if(!document.getElementById('pil-mapa'))return;
    const map=L.map(cont).setView([pts[0].lat,pts[0].lng],12);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap'}).addTo(map);
    const latlngs=[];
    pts.forEach(p=>{const mk=L.marker([p.lat,p.lng]).addTo(map);if(p.n!=null)mk.bindTooltip(String(p.n),{permanent:true,direction:'center',className:'rd-num'});latlngs.push([p.lat,p.lng]);});
    if(pts.length>1)L.polyline(latlngs,{color:'#2e7d32',weight:3,opacity:.85}).addTo(map);
    map.fitBounds(latlngs,{maxZoom:16,padding:[30,30]});
    setTimeout(()=>{try{map.invalidateSize();}catch(e){}},150);
  }catch(e){cont.innerHTML='<div style="padding:16px;text-align:center;color:var(--muted-2);font-size:12px">No se pudo cargar el mapa.</div>';}
}

// ---- Corte de caja del piloto (del día) ----
function corteCajaHTML(entregas,pid,propia){
  const hoy=fechaHoyGT();
  // Cobros del repartidor que se está viendo. El cobro guarda el NOMBRE de
  // quien lo hizo: en la ruta propia es el usuario actual; si logística está
  // viendo la ruta de otro, se buscan los nombres ligados a ese piloto.
  const nombres=new Set();
  if(propia)nombres.add(currentUser);
  else if(pid!=null){
    (typeof usuarios!=='undefined'?usuarios:[]).filter(u=>String(u.pilotoId)===String(pid)).forEach(u=>nombres.add(u.nombre));
    const _p=(typeof pilotos!=='undefined'?pilotos:[]).find(p=>String(p.id)===String(pid)); if(_p)nombres.add(_p.nombre);
  }
  // Los de hoy (fecha de Guatemala, no UTC: un cobro a las 7 pm ya es "mañana"
  // en UTC) + los de días anteriores que siguen sin depositar.
  const cobrosHoy=cobrosRuta.filter(c=>nombres.has(c.piloto)&&(fechaLocalDe(c.fecha)===hoy||c.estado==='cobrado'));
  // Contraseñas y créditos de hoy desde entregaInfo
  const entregadasHoy=entregas.filter(d=>estadoEntrega(d)==='entregado'&&fechaLocalDe(d.entregaInfo?.fecha)===hoy);
  const contrasenas=[],credito=[];
  entregadasHoy.forEach(d=>{const ei=d.entregaInfo||{};const dn=d.serie?d.serie+'-'+d.numeroDte:'PED-'+padn(d.numero);
    if(ei.modoPago==='contrasena')contrasenas.push({dn,cliente:d.clienteComercial||d.clienteNombre,contra:ei.contrasena});
    else if(ei.modoPago==='credito'||ei.modoPago==='pagada')credito.push({dn:dn+(ei.modoPago==='pagada'?' (ya pagada)':''),cliente:d.clienteComercial||d.clienteNombre,recibe:ei.recibe});
  });
  if(!cobrosHoy.length&&!contrasenas.length&&!credito.length)return '';
  // Totales: sólo lo cobrado HOY (lo atrasado sin depositar se lista aparte).
  const cobrosDia=cobrosHoy.filter(c=>fechaLocalDe(c.fecha)===hoy);
  const efectivo=cobrosDia.filter(c=>c.modo==='efectivo');
  const cheques=cobrosDia.filter(c=>c.modo==='cheque');
  const totalEf=efectivo.reduce((s,c)=>s+c.monto,0);
  const totalCh=cheques.reduce((s,c)=>s+c.monto,0);
  const EST_COBRO={cobrado:['Por depositar','b-warn'],depositado:['Depositado','b-info'],recibido:['Recibido por logística','b-info'],procesado:['Procesado','b-ok']};
  const fila=(lbl,val,color)=>`<div style="display:flex;justify-content:space-between;padding:9px 0;border-bottom:1px solid var(--line)"><span style="font-size:13px">${lbl}</span><span class="num" style="font-weight:700;${color?'color:'+color:''}">${val}</span></div>`;
  const esMiCorte=!!propia;
  const cobroRow=c=>{const [en,ec]=EST_COBRO[c.estado];
    const btnBoleta=(c.estado==='cobrado'&&esMiCorte)?`<button class="btn btn-primary btn-sm" style="margin-top:6px;padding:5px 10px;font-size:11px" onclick="agregarBoleta(${c.id})">+ Agregar boleta de depósito</button>`:'';
    return `<div style="padding:9px 0;border-bottom:1px solid var(--line);font-size:12px">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
      <div><b>${c.docNum}</b> · ${c.cliente}${fechaLocalDe(c.fecha)!==hoy?` <span class="badge b-warn" style="font-size:9.5px">del ${fdate(c.fecha)}</span>`:''}<div style="color:var(--muted-2);font-size:10.5px">${c.modo==='efectivo'?'💵 Efectivo':'🏦 Cheque '+(c.cheque||'')} · Recibo ${c.noRecibo}${c.noBoleta?' · Boleta '+c.noBoleta:''}</div></div>
      <div style="text-align:right;white-space:nowrap"><div class="num" style="font-weight:700">${money(c.monto)}</div><span class="badge ${ec}" style="font-size:9.5px">${en}</span></div>
    </div>${btnBoleta}
  </div>`;};
  const porDepositar=cobrosHoy.filter(c=>c.estado==='cobrado');
  return `<div class="panel" style="margin-top:16px">
    <div class="panel-head"><h3>💰 Corte del día</h3><span style="font-size:12px;color:var(--muted)">${fdate(new Date())}</span></div>
    ${(esMiCorte&&porDepositar.length>=2)?`<div style="padding:12px 18px 0"><button class="btn btn-primary btn-sm" onclick="agregarBoletaVarios()">🏦 Deposité varios con una sola boleta</button></div>`:''}
    <div class="panel-body">
      ${fila('💵 Efectivo cobrado ('+efectivo.length+')',money(totalEf),'var(--green)')}
      ${fila('🏦 Cheques cobrados ('+cheques.length+')',money(totalCh))}
      ${fila('📄 Contraseñas de pago',contrasenas.length)}
      ${fila('✍️ Entregas a crédito',credito.length)}
      <div style="display:flex;justify-content:space-between;padding:12px 0 4px"><span style="font-weight:700">Total cobrado</span><span class="num" style="font-weight:700;font-size:17px">${money(totalEf+totalCh)}</span></div>
      ${cobrosHoy.length?`<div style="margin-top:14px"><div style="font-size:10.5px;font-weight:700;color:var(--muted-2);text-transform:uppercase;letter-spacing:.5px;margin-bottom:6px">Cobros del día</div>${cobrosHoy.map(cobroRow).join('')}</div>`:''}
      ${contrasenas.length?`<div style="margin-top:12px"><div style="font-size:10.5px;font-weight:700;color:var(--muted-2);text-transform:uppercase;letter-spacing:.5px;margin-bottom:6px">Contraseñas para seguimiento</div>${contrasenas.map(c=>`<div style="font-size:12px;color:var(--muted);padding:3px 0">${c.contra} — ${c.cliente}</div>`).join('')}</div>`:''}
      <div class="note" style="background:${porDepositar.length?'var(--warn-bg)':'var(--ok-bg)'};color:${porDepositar.length?'#7A4A07':'var(--ok)'};border-color:rgba(168,130,0,.2);margin-top:14px;margin-bottom:0"><svg viewBox="0 0 24 24"><path d="M12 16v-4M12 8h.01"/><circle cx="12" cy="12" r="10"/></svg><span>${porDepositar.length?`Tenés <b>${porDepositar.length} cobro(s) por depositar</b>. Depositá en el banco y anotá la boleta (si fue un solo depósito, usá «Deposité varios con una sola boleta»).`:'Todos tus cobros tienen boleta. Entregá las boletas y recibos a logística.'}</span></div>
    </div>
  </div>`;
}

// El piloto agrega la boleta de depósito a un cobro (en su cierre, ya pasó por el banco)

// =====================================================================
//  EVIDENCIAS — todas las entregas y paradas con su prueba, en un lugar
// =====================================================================
// Junta, por fecha: entregas completas, entregas parciales, entregas que
// no se pudieron hacer, paradas completadas y paradas que no se pudieron
// hacer. Cada fila abre el detalle con firma y foto (se traen al abrir).
let _evidFiltros=null, _evidLista=[];
const _EVID_TIPOS={
  entregado:['Entregada','b-ok'], parcial:['Entrega parcial','b-warn'], noentregado:['No se entregó','b-danger'],
  parada:['Parada hecha','b-info'], paradano:['Parada no hecha','b-danger']
};
const _evidPago=ei=>({efectivo:'Efectivo '+money(ei.monto||0)+(ei.noRecibo?' · recibo '+ei.noRecibo:''),cheque:'Cheque '+(ei.cheque||'')+' '+money(ei.monto||0)+(ei.noRecibo?' · recibo '+ei.noRecibo:''),contrasena:'Contraseña '+(ei.contrasena||''),credito:'A crédito',pagada:'Ya estaba pagada',prestamo:'Instalación (préstamo)'}[ei.modoPago]||(ei.modo==='masivo'?'Marcada entregada en bloque':''));
function _evidFechaLocal(iso){ try{ return fechaLocalDe(iso); }catch(e){ return String(iso||'').slice(0,10); } }
function _evidDefaults(){
  const hoy=fechaHoyGT(); const d=new Date(hoy+'T12:00:00'); d.setDate(d.getDate()-6);
  return {desde:d.toISOString().slice(0,10),hasta:hoy,piloto:'',tipo:'',q:''};
}
function _evidRegistros(){
  const out=[];
  const refDoc=d=>(d.serie&&d.numeroDte)?(d.serie+'-'+d.numeroDte):refPed(d);
  (documentos||[]).forEach(d=>{
    const ei=d.entregaInfo; if(!ei)return;
    const base={kind:'doc',id:d.id,ref:refDoc(d),tipoDoc:({cambiaria:'Factura',envio:'Nota de envío',prestamo:'Nota de préstamo',pedido:'Pedido'})[d.tipoDoc]||'Documento',cliente:d.clienteComercial||d.clienteNombre||'',empresa:d.empresa};
    if(d.estadoEntrega==='entregado'&&ei.fecha){
      out.push({...base,tipo:'entregado',fecha:ei.fecha,piloto:ei.piloto||'',quien:ei.recibe||'',detalle:[_evidPago(ei),ei.observacion?'Obs.: '+ei.observacion:''].filter(Boolean).join(' · '),
        firma:!!(ei.evidencia||ei.firma),foto:!!ei.conFoto});
    }
    (Array.isArray(ei.parciales)?ei.parciales:[]).forEach((p,i)=>{
      const det=Object.entries(p.lineas||{}).map(([k,q])=>q+'× '+(((d.items||[])[k]||{}).nombre||'')).join(', ');
      out.push({...base,tipo:'parcial',idx:i,fecha:p.fecha,piloto:p.piloto||'',quien:p.recibe||'',detalle:['Entregó: '+det,_evidPago(p)].filter(Boolean).join(' · '),firma:!!p.firma,foto:false});
    });
    (Array.isArray(ei.intentos)?ei.intentos:[]).forEach((x,i)=>{
      out.push({...base,tipo:'noentregado',idx:i,fecha:x.fecha,piloto:x.piloto||'',quien:'',detalle:x.motivo+(x.comentario?' — '+x.comentario:''),firma:false,foto:false});
    });
  });
  (typeof paradasRuta!=='undefined'?paradasRuta:[]).forEach(p=>{
    const hi=p.hechaInfo||{};
    const nomPil=()=>{const pl=pilotos.find(q=>q.id===p.pilotoId);return (pl&&pl.nombre)||_nombreRepartidor(p.pilotoId)||'';};
    const base={kind:'parada',id:p.id,ref:'Parada · '+(p.motivo||'Otro'),tipoDoc:'Parada',cliente:p.titulo||'',empresa:null};
    if(p.hecha&&p.hechaFecha){
      out.push({...base,tipo:'parada',fecha:p.hechaFecha,piloto:hi.piloto||nomPil(),quien:hi.atendio||'',detalle:hi.resultado||'(se cerró antes de que se pidiera evidencia)',firma:!!(hi.conFirma||hi.firma),foto:!!hi.conFoto});
    }
    (Array.isArray(hi.intentos)?hi.intentos:[]).forEach((x,i)=>{
      out.push({...base,tipo:'paradano',idx:i,fecha:x.fecha,piloto:x.piloto||nomPil(),quien:'',detalle:x.motivo+(x.comentario?' — '+x.comentario:''),firma:false,foto:false});
    });
  });
  return out.sort((a,b)=>String(b.fecha).localeCompare(String(a.fecha)));
}
function renderEvidencias(){
  const box=document.getElementById('evid-body'); if(!box)return;
  if(!_evidFiltros)_evidFiltros=_evidDefaults();
  const f=_evidFiltros;
  const todos=_evidRegistros();
  const pilotosSet=[...new Set(todos.map(r=>r.piloto).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'es'));
  const qn=(typeof _normBusq==='function'?_normBusq(f.q):String(f.q||'').toLowerCase());
  const lista=todos.filter(r=>{
    const dia=_evidFechaLocal(r.fecha);
    if(f.desde&&dia<f.desde)return false;
    if(f.hasta&&dia>f.hasta)return false;
    if(f.piloto&&r.piloto!==f.piloto)return false;
    if(f.tipo==='entregas'&&r.kind!=='doc')return false;
    if(f.tipo==='paradas'&&r.kind!=='parada')return false;
    if(['entregado','parcial','noentregado','parada','paradano'].includes(f.tipo)&&r.tipo!==f.tipo)return false;
    if(qn){const t=(typeof _normBusq==='function'?_normBusq:(x=>String(x).toLowerCase()))([r.ref,r.cliente,r.piloto,r.quien,r.detalle].join(' '));if(!t.includes(qn))return false;}
    return true;
  });
  _evidLista=lista;
  const cnt=t=>lista.filter(r=>r.tipo===t).length;
  const k=[
    {lbl:'Entregadas',val:cnt('entregado'),ic:'i-green'},
    {lbl:'Parciales',val:cnt('parcial'),ic:'i-warn'},
    {lbl:'No se entregó',val:cnt('noentregado'),ic:'i-warn'},
    {lbl:'Paradas hechas',val:cnt('parada'),ic:'i-blue'},
    {lbl:'Con firma',val:lista.filter(r=>r.firma).length,ic:'i-lime'},
    {lbl:'Con foto',val:lista.filter(r=>r.foto).length,ic:'i-lime'},
  ];
  const opt=(v,l,sel)=>`<option value="${escHtml(v)}"${sel===v?' selected':''}>${escHtml(l)}</option>`;
  box.innerHTML=`
    <div class="panel"><div class="panel-body evid-filtros">
      <div><label>Desde</label><input type="date" id="ev-desde" value="${f.desde}" onchange="_evidSet('desde',this.value)"></div>
      <div><label>Hasta</label><input type="date" id="ev-hasta" value="${f.hasta}" onchange="_evidSet('hasta',this.value)"></div>
      <div><label>Repartidor</label><select id="ev-piloto" onchange="_evidSet('piloto',this.value)">${opt('','Todos',f.piloto)}${pilotosSet.map(n=>opt(n,n,f.piloto)).join('')}</select></div>
      <div><label>Mostrar</label><select id="ev-tipo" onchange="_evidSet('tipo',this.value)">${opt('','Todo',f.tipo)}${opt('entregas','Solo entregas',f.tipo)}${opt('paradas','Solo paradas',f.tipo)}${opt('entregado','Entregadas',f.tipo)}${opt('parcial','Entregas parciales',f.tipo)}${opt('noentregado','No se entregó',f.tipo)}${opt('parada','Paradas hechas',f.tipo)}${opt('paradano','Paradas no hechas',f.tipo)}</select></div>
      <div class="evid-buscar"><label>Buscar</label><input id="ev-q" value="${escHtml(f.q)}" placeholder="Cliente, documento, quién recibió…" oninput="_evidBuscar(this.value)"></div>
      <div class="evid-botones"><button class="btn btn-ghost btn-sm" onclick="_evidRango(0)">Hoy</button><button class="btn btn-ghost btn-sm" onclick="_evidRango(6)">7 días</button><button class="btn btn-ghost btn-sm" onclick="_evidRango(29)">30 días</button><button class="btn btn-primary btn-sm" onclick="exportarEvidencias()">Excel</button></div>
    </div></div>
    <div class="kpis evid-kpis" id="ev-kpis">${k.map(x=>`<div class="kpi"><div class="k-lbl">${x.lbl}</div><div class="k-val num">${x.val}</div></div>`).join('')}</div>
    <div class="panel"><div class="panel-head"><h3>Registro de entregas y paradas</h3><span style="font-size:12px;color:var(--muted)">${lista.length} registro${lista.length!==1?'s':''}</span></div>
    ${lista.length?`<div class="evid-cards">${lista.map((r,i)=>{const [tl,tc]=_EVID_TIPOS[r.tipo];return `<div class="ent-card" onclick="verEvidencia(${i})" style="cursor:pointer">
        <div class="ent-meta" style="justify-content:space-between"><span class="badge ${tc}">${tl}</span><span>${escHtml(fdatehora(r.fecha))}</span></div>
        <div class="ent-nombre">${escHtml(r.cliente)}${r.empresa&&typeof empTag==='function'?' '+empTag(r.empresa):''}</div>
        <div class="ent-meta"><span>${escHtml(r.ref)}${r.kind==='doc'?' · '+escHtml(r.tipoDoc):''}</span></div>
        <div class="ent-dir">🚚 ${escHtml(r.piloto||'—')}${r.quien?` · ${r.kind==='doc'?'recibió':'atendió'} <b>${escHtml(r.quien)}</b>`:''}</div>
        ${r.detalle?`<div class="ent-items">${escHtml(r.detalle)}</div>`:''}
        <div class="ent-meta" style="justify-content:space-between"><span>${r.firma?'✍️ Firma':''}${r.firma&&r.foto?' · ':''}${r.foto?'📷 Foto':''}${!r.firma&&!r.foto?'Sin firma ni foto':''}</span><span class="btn btn-ghost btn-sm">Ver</span></div>
      </div>`;}).join('')}</div>
    <table class="evid-tabla no-cards"><thead><tr><th>Fecha</th><th>Tipo</th><th>Cliente / documento</th><th>Repartidor · recibió</th><th>Detalle</th><th>Prueba</th><th></th></tr></thead><tbody>
      ${lista.map((r,i)=>{const [tl,tc]=_EVID_TIPOS[r.tipo];return `<tr style="cursor:pointer" onclick="verEvidencia(${i})">
        <td style="white-space:nowrap">${escHtml(fdatehora(r.fecha))}</td>
        <td><span class="badge ${tc}">${tl}</span></td>
        <td><div style="font-weight:600">${escHtml(r.cliente)}${r.empresa&&typeof empTag==='function'?' '+empTag(r.empresa):''}</div><div style="font-size:11.5px;color:var(--muted)">${escHtml(r.ref)}${r.kind==='doc'?' · '+escHtml(r.tipoDoc):''}</div></td>
        <td><div>${escHtml(r.piloto||'—')}</div>${r.quien?`<div style="font-size:11.5px;color:var(--muted)">${r.kind==='doc'?'recibió':'atendió'}: <b style="color:var(--ink)">${escHtml(r.quien)}</b></div>`:''}</td>
        <td class="evid-det">${escHtml(r.detalle||'')}</td>
        <td style="white-space:nowrap">${r.firma?'<span title="Tiene firma">✍️ Firma</span>':''}${r.firma&&r.foto?' · ':''}${r.foto?'<span title="Tiene foto">📷 Foto</span>':''}${!r.firma&&!r.foto?'<span style="color:var(--muted-2)">—</span>':''}</td>
        <td><button class="btn btn-ghost btn-sm" onclick="event.stopPropagation();verEvidencia(${i})">Ver</button></td>
      </tr>`;}).join('')}
    </tbody></table>`:'<div class="empty">No hay entregas ni paradas en ese período con esos filtros.</div>'}</div>`;
  if(typeof _tarjetasMovil==='function')_tarjetasMovil();
}
window.renderEvidencias=renderEvidencias;
function _evidSet(k,v){ if(!_evidFiltros)_evidFiltros=_evidDefaults(); _evidFiltros[k]=v; renderEvidencias(); }
let _evidT=null;
function _evidBuscar(v){ if(!_evidFiltros)_evidFiltros=_evidDefaults(); _evidFiltros.q=v; clearTimeout(_evidT); _evidT=setTimeout(()=>{renderEvidencias();const i=document.getElementById('ev-q');if(i){i.focus();i.setSelectionRange(i.value.length,i.value.length);}},250); }
function _evidRango(dias){ if(!_evidFiltros)_evidFiltros=_evidDefaults(); const hoy=fechaHoyGT(); const d=new Date(hoy+'T12:00:00'); d.setDate(d.getDate()-dias); _evidFiltros.desde=d.toISOString().slice(0,10); _evidFiltros.hasta=hoy; renderEvidencias(); }
Object.assign(window,{_evidSet,_evidBuscar,_evidRango});
// Detalle de un registro, con su firma y foto.
async function verEvidencia(i){
  const r=_evidLista[i]; if(!r)return;
  const [tl,tc]=_EVID_TIPOS[r.tipo];
  const fila=(l,v)=>v?`<div style="display:flex;gap:10px;padding:5px 0;border-bottom:1px solid var(--line)"><div style="flex:0 0 120px;color:var(--muted);font-size:12px">${l}</div><div style="flex:1;font-size:13px">${v}</div></div>`:'';
  let cuerpo=`<div style="margin-bottom:10px"><span class="badge ${tc}">${tl}</span> <b>${escHtml(r.ref)}</b> · ${escHtml(r.cliente)}</div>`+
    fila('Fecha',escHtml(fdatehora(r.fecha)))+fila('Repartidor',escHtml(r.piloto||'—'))+fila(r.kind==='doc'?'Recibió':'Atendió',escHtml(r.quien||''))+fila('Detalle',escHtml(r.detalle||''));
  cuerpo+=`<div id="evd-media" style="display:flex;gap:16px;flex-wrap:wrap;margin-top:14px"><span style="font-size:12px;color:var(--muted)">${(r.firma||r.foto)?'Cargando firma y foto…':''}</span></div>`;
  if(r.kind==='doc')cuerpo+=`<div style="margin-top:14px"><button class="btn btn-ghost btn-sm" onclick="closeMod();verDoc(${r.id})">Abrir el documento completo</button></div>`;
  openMod('Evidencia · '+tl,cuerpo,()=>closeMod());
  const sv=document.getElementById('m-save'); if(sv)sv.textContent='Cerrar';
  const media=document.getElementById('evd-media'); if(!media)return;
  const img=(src,lbl,big)=>`<div style="text-align:center"><img src="${src}" style="${big?'max-width:280px;max-height:220px;border-radius:8px;border:1px solid var(--line)':'max-width:220px;max-height:90px;border-bottom:1.5px solid var(--ink)'}"><div style="font-size:10.5px;color:var(--muted-2);margin-top:3px">${lbl}</div></div>`;
  let firma='',foto='',fotoBorrada=false;
  if(r.kind==='doc'){
    const d=documentos.find(x=>x.id===r.id); const ei=(d&&d.entregaInfo)||{};
    if(r.tipo==='parcial'){ const p=(ei.parciales||[])[r.idx]||{}; firma=p.firma||''; }
    else if(r.tipo==='entregado'){
      const ev=(typeof traerEvidenciaEntrega==='function'&&d)?await traerEvidenciaEntrega(d):null;
      firma=(ev&&ev.firma)||ei.firma||''; foto=(ev&&ev.foto)||''; fotoBorrada=!foto&&!!ei.conFoto;
    }
  }else if(r.tipo==='parada'){
    const p=paradasRuta.find(x=>x.id===r.id);
    const ev=(typeof traerEvidenciaParada==='function'&&p)?await traerEvidenciaParada(p):null;
    firma=(ev&&ev.firma)||(p&&p.hechaInfo&&p.hechaInfo.firma)||''; foto=(ev&&ev.foto)||''; fotoBorrada=!foto&&!!(p&&p.hechaInfo&&p.hechaInfo.conFoto);
  }
  media.innerHTML=(firma?img(firma,'Firma',false):'')+(foto?img(foto,'Foto',true):'')+
    (fotoBorrada?'<span style="font-size:11.5px;color:var(--muted-2);align-self:center">📷 Tuvo foto, pero ya se borró (se guardan 30 días).</span>':'')+
    (!firma&&!foto&&!fotoBorrada?'<span style="font-size:12px;color:var(--muted-2)">Sin firma ni foto.</span>':'');
}
window.verEvidencia=verEvidencia;
function exportarEvidencias(){
  if(typeof XLSX==='undefined'){toast('No se pudo exportar','Falta la librería de Excel',true);return;}
  if(!_evidLista.length){toast('Nada que exportar','No hay registros con esos filtros',false);return;}
  const data=_evidLista.map(r=>({Fecha:fdatehora(r.fecha),Tipo:_EVID_TIPOS[r.tipo][0],Documento:r.ref,'Cliente / parada':r.cliente,Repartidor:r.piloto||'','Recibió / atendió':r.quien||'',Detalle:r.detalle||'',Firma:r.firma?'Sí':'No',Foto:r.foto?'Sí':'No'}));
  const ws=XLSX.utils.json_to_sheet(data); const wb=XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb,ws,'Evidencias');
  const f=_evidFiltros||{}; const fn='Evidencias_entregas_'+(f.desde||'')+'_a_'+(f.hasta||'')+'.xlsx';
  if(typeof descargarXlsx==='function')descargarXlsx(XLSX,wb,fn); else XLSX.writeFile(wb,fn);
  toast('✓ Excel descargado',fn);
}
window.exportarEvidencias=exportarEvidencias;

// =====================================================================
//  DASHBOARD DEL REPARTIDOR — su ruta del día de un vistazo
// =====================================================================
function _ppDestino(it){
  // Punto para navegar: pin del cliente/parada, o su dirección escrita.
  if(it.t==='d'){ const r=_rutaParadaDe(it.o); return r?{q:r,ll:/^-?\d+(\.\d+)?,-?\d+(\.\d+)?$/.test(r)?r:null}:null; }
  const p=it.o; if(p.lat!=null&&p.lng!=null){const ll=Number(p.lat)+','+Number(p.lng);return {q:ll,ll};}
  return p.direccion?{q:p.direccion+', Guatemala',ll:null}:null;
}
// Botones para ir a UNA parada: Google Maps y Waze (pin, o la dirección).
function _navBtnsHTML(it){
  const dest=_ppDestino(it); if(!dest)return '';
  const g='https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(dest.q);
  const w=dest.ll?'https://waze.com/ul?ll='+dest.ll+'&navigate=yes':'https://waze.com/ul?q='+encodeURIComponent(dest.q)+'&navigate=yes';
  return `<div class="ent-nav"><a class="btn btn-ghost btn-sm" href="${g}" target="_blank" rel="noopener">🧭 Maps</a><a class="btn btn-ghost btn-sm" href="${w}" target="_blank" rel="noopener">🚗 Waze</a>${dest.ll?'':'<span>va a la dirección escrita</span>'}</div>`;
}
function renderPanelPiloto(){
  const box=document.getElementById('panel-piloto'); if(!box)return;
  const pid=miPilotoId();
  const hoy=fechaHoyGT();
  const h=new Date().getHours(); const saludo=h<12?'Buenos días':h<19?'Buenas tardes':'Buenas noches';
  const fechaLarga=new Date().toLocaleDateString('es-GT',{weekday:'long',day:'numeric',month:'long'});
  const docsMios=pid==null?[]:docsDespachables().filter(d=>String(d.pilotoId)===String(pid));
  const pend=docsMios.filter(d=>estadoEntrega(d)!=='entregado'&&_delDia(d)); // lo programado para otro día no cuenta hoy
  const porCargar=pend.filter(d=>['sin','asignado','preparado'].includes(estadoEntrega(d))).length;
  const enRuta=pend.filter(d=>estadoEntrega(d)==='ruta').length;
  const entHoy=docsMios.filter(d=>estadoEntrega(d)==='entregado'&&fechaLocalDe(d.entregaInfo?.fecha)===hoy).length;
  const pars=pid==null?[]:_paradasPiloto(pid);
  const parsHechasHoy=pid==null?0:(typeof paradasRuta!=='undefined'?paradasRuta:[]).filter(p=>String(p.pilotoId||'')===String(pid)&&p.hecha&&fechaLocalDe(p.hechaFecha)===hoy).length;
  const listas=entHoy+parsHechasHoy, total=listas+pend.length+pars.length;
  const pct=total?Math.round(listas*100/total):0;
  const nomCli=d=>d.clienteComercial||d.clienteNombre||'';
  // Toda la ruta pendiente en orden (sin número, al final).
  const todo=pend.map(d=>({t:'d',o:d})).concat(pars.map(p=>({t:'p',o:p}))).sort((a,b)=>(a.o.ordenRuta??999)-(b.o.ordenRuta??999));
  const sig=todo[0];

  // ── Próxima parada ──
  let sigHTML=`<div class="pp-vacio">🎉<div><b>¡Ruta terminada!</b><br>No tenés entregas ni paradas pendientes.</div></div>`;
  if(sig){
    const o=sig.o, esD=sig.t==='d';
    const nombre=esD?nomCli(o):o.titulo;
    const dir=esD?dirEntrega(o):(o.direccion||'—');
    const hora=esD?_horaLimTxtDoc(o):o.horaLimite;
    const cli=esD?clientes.find(c=>c.id===o.clienteId):null;
    const tel=esD?(cli?.contactoCompras?.telefono||cli?.contactoPagos?.telefono||''):(o.telefono||'');
    const tipo=esD?(((o.serie&&o.numeroDte)?o.serie+'-'+o.numeroDte:refPed(o))+' · '+({cambiaria:'Factura',envio:'Nota de envío',prestamo:'Nota de préstamo'}[o.tipoDoc]||'Pedido')+' · '+money(o.totales.total)):('Parada · '+(o.motivo||'Otro'));
    const dest=_ppDestino(sig);
    const gUrl=dest?'https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(dest.q):'';
    const wUrl=dest?(dest.ll?'https://waze.com/ul?ll='+dest.ll+'&navigate=yes':'https://waze.com/ul?q='+encodeURIComponent(dest.q)+'&navigate=yes'):'';
    sigHTML=`<div class="pp-sig">
      <div class="pp-sig-top">${o.ordenRuta!=null?`<span class="ent-num">${o.ordenRuta}</span>`:''}<div style="min-width:0"><div class="pp-sig-nom">${escHtml(nombre)}</div><div class="pp-sig-tipo">${escHtml(tipo)}</div></div></div>
      <div class="pp-sig-dir">📍 ${escHtml(dir)}</div>
      ${hora?`<div class="pp-chip pp-chip-warn">⏰ Recibe antes de ${escHtml(hora)}</div>`:''}
      ${esD&&o.preparacion&&o.preparacion.parcial?`<div class="pp-chip">📦 Llevás solo una parte</div>`:''}
      <div class="pp-sig-acts">
        ${gUrl?`<a class="btn btn-primary" href="${gUrl}" target="_blank" rel="noopener">🧭 Navegar</a><a class="btn btn-ghost" href="${wUrl}" target="_blank" rel="noopener">Waze</a>`:'<span class="pp-mute">Sin dirección para navegar</span>'}
        ${tel?`<a class="btn btn-ghost" href="tel:${escHtml(String(tel).replace(/[^\d+]/g,''))}">📞 Llamar</a>`:''}
      </div></div>`;
  }

  // ── Avisos ──
  const avisos=[];
  {const dd=pid!=null?cuadreDeuda(pid):null; if(dd)avisos.push(['💰','danger',`<b>Pendiente de entregar en bodega</b> desde el ${fdate(dd.desde+'T12:00:00')} (${_haceDias(dd.dias)}): ${escHtml(cuadreDeudaTxt(dd))}. Entregalo a logística.`]);}
  pend.filter(d=>d.entregaInfo&&d.entregaInfo.noEntregado).forEach(d=>avisos.push(['✕','danger',`<b>${escHtml(nomCli(d))}</b>: no se pudo entregar (${escHtml(d.entregaInfo.noEntregado.motivo||'')}). Sigue en tu ruta.`]));
  pars.filter(p=>p.hechaInfo&&p.hechaInfo.noHecha).forEach(p=>avisos.push(['✕','danger',`<b>${escHtml(p.titulo)}</b>: no se pudo hacer (${escHtml(p.hechaInfo.noHecha.motivo||'')}). Sigue en tu ruta.`]));
  try{ const risk=_riesgosHora(pend.slice().sort((a,b)=>(a.ordenRuta??999)-(b.ordenRuta??999))); pend.filter(d=>risk.has(d.id)).forEach(d=>avisos.push(['⏰','warn',`<b>${escHtml(nomCli(d))}</b> recibe antes de ${escHtml(_horaLimTxtDoc(d))} y quedó tarde en tu ruta. Avisale a logística.`])); }catch(e){}
  const sinDir=todo.filter(it=>!_ppDestino(it)).length;
  if(sinDir)avisos.push(['📍','warn',`${sinDir} parada${sinDir!==1?'s':''} sin dirección ni ubicación. Cuando llegués, tocá <b>Guardar ubicación</b>.`]);

  // ── La ruta en orden ──
  const EST={sin:['Por cargar','muted'],asignado:['Por cargar','muted'],preparado:['Lista para cargar','info'],ruta:['En ruta','ok']};
  const rutaHTML=todo.slice(0,8).map((it,i)=>{const o=it.o,esD=it.t==='d';
    const [lbl,cls]=esD?(EST[estadoEntrega(o)]||['Pendiente','muted']):[o.motivo||'Parada','purple'];
    const hora=esD?_horaLimTxtDoc(o):o.horaLimite;
    return `<button class="pp-paso${i===0?' on':''}" onclick="go('misentregas')"><span class="pp-paso-n">${o.ordenRuta!=null?o.ordenRuta:'·'}</span>
      <span class="pp-paso-t"><b>${escHtml(esD?nomCli(o):o.titulo)}</b><small>${escHtml(esD?dirEntrega(o):(o.direccion||''))}</small></span>
      <span class="pp-paso-r"><span class="pp-tag pp-tag-${cls}">${escHtml(lbl)}</span>${hora?`<small>⏰ ${escHtml(hora)}</small>`:''}</span></button>`;}).join('');

  // ── Recordatorios ──
  const recs=(typeof recVisibles==='function'?recVisibles():[]).filter(r=>!r.hecho&&r.fechaVencimiento&&r.fechaVencimiento<=hoy).sort((a,b)=>(a.fechaVencimiento||'').localeCompare(b.fechaVencimiento||''));
  const proxRec=(typeof recVisibles==='function'?recVisibles():[]).filter(r=>!r.hecho&&r.fechaVencimiento&&r.fechaVencimiento>hoy).length;
  const recHTML=recs.length?recs.map(r=>`<label class="pp-rec"><input type="checkbox" onchange="_ppRecHecho(${r.id})"><span><b>${escHtml(r.titulo)}</b>${r.nota?`<small>${escHtml(r.nota)}</small>`:''}<small>${r.fechaVencimiento<hoy?`<span style="color:var(--danger);font-weight:600">Atrasado · ${escHtml(fdate(r.fechaVencimiento+'T12:00:00'))}</span>`:'Para hoy'}${r.creadoPor&&r.creadoPor!==currentUser?' · de '+escHtml(r.creadoPor):''}</small></span></label>`).join('')
    :`<div class="pp-mute">No tenés recordatorios para hoy.${proxRec?` Tenés ${proxRec} próximo${proxRec!==1?'s':''}.`:''}</div>`;

  // ── Cuadre del día: lo que tiene que entregar en bodega ──
  const its=(pid!=null&&typeof _cuadreItems==='function')?_cuadreItems(pid,hoy):[];
  const ef=its.filter(x=>x.grupo==='efectivo'&&x.fisico&&!x.recibido), ch=its.filter(x=>x.grupo==='cheque'&&!x.recibido);
  const sum=a=>a.reduce((s,x)=>s+(x.monto||0),0);
  const docsC=its.filter(x=>!['efectivo','cheque'].includes(x.grupo));
  const recib=its.filter(x=>x.recibido).length;
  const cerr=_ppCuadre&&_ppCuadre.dia===hoy?_ppCuadre.row:null;
  const ICO={efectivo:'💵',cheque:'🏦',contrasena:'📄',firmada:'✍️',regresa:'↩️',recolecta:'📦'};
  const cuadreHTML=!its.length?'<div class="pp-mute">Hoy todavía no tenés nada que entregar en el cuadre.</div>':`
    ${cerr?`<div class="pp-cuadre-ok">✓ Cuadre cerrado por <b>${escHtml(cerr.cerrado_por||'')}</b>${Number(cerr.diferencia)?` · <span style="color:var(--danger)">${Number(cerr.diferencia)>0?'sobraron':'faltaron'} ${money(Math.abs(cerr.diferencia))}</span>`:' · cuadró'}</div>`:''}
    <div class="pp-dinero">
      <div><small>Efectivo en mano</small><b>${money(sum(ef))}</b><small>${ef.length} cobro${ef.length!==1?'s':''}</small></div>
      <div><small>Cheques</small><b>${money(sum(ch))}</b><small>${ch.length} cheque${ch.length!==1?'s':''}</small></div>
    </div>
    ${docsC.length?`<div class="pp-cq">${docsC.map(x=>`<div class="pp-cq-i${x.recibido?' ok':''}"><span>${x.recibido?'✓':ICO[x.grupo]||'•'}</span><span>${escHtml(x.titulo)}<small>${escHtml(x.sub||'')}</small></span></div>`).join('')}</div>`:''}
    <div class="pp-cq-pie">${recib} de ${its.length} recibido${its.length!==1?'s':''} por logística</div>`;

  box.innerHTML=`
    <div class="resumen-dia pp-hero">
      <div class="rd-hi">${saludo}, ${escHtml(String(currentUser||'').split(' ')[0])} 👋</div>
      <div class="rd-fecha">${escHtml(fechaLarga.charAt(0).toUpperCase()+fechaLarga.slice(1))} · tu ruta de hoy</div>
      ${vehiculoDe(pid)?`<div class="pp-veh">🚐 Hoy llevas el panel <b>${escHtml(vehiculoDe(pid))}</b></div>`:''}
      <div class="pp-prog"><div class="pp-prog-txt"><b>${listas}</b> de ${total} listas${total&&listas===total?' · ¡terminaste! 🎉':''}</div><div class="pp-prog-bar"><span style="width:${pct}%"></span></div></div>
      <div class="rd-grid">
        <div class="rd-item"><div class="rd-lbl">Por cargar</div><div class="rd-val">${porCargar}</div><div class="rd-sub">en bodega</div></div>
        <div class="rd-item"><div class="rd-lbl">En ruta</div><div class="rd-val">${enRuta}</div><div class="rd-sub">en el carro</div></div>
        <div class="rd-item"><div class="rd-lbl">Entregadas</div><div class="rd-val">${entHoy}</div><div class="rd-sub">hoy</div></div>
        <div class="rd-item"><div class="rd-lbl">Paradas</div><div class="rd-val">${pars.length}</div><div class="rd-sub">pendientes</div></div>
      </div>
    </div>
    <div class="pp-cols">
      <div class="pp-col">
        <div class="panel"><div class="panel-head"><h3>➡️ Tu próxima parada</h3>${todo.length>1?`<span class="pp-mute">y ${todo.length-1} más</span>`:''}</div><div class="panel-body">${sigHTML}</div></div>
        ${avisos.length?`<div class="panel pp-avisos"><div class="panel-head"><h3>⚠️ Avisos</h3><span class="badge b-warn">${avisos.length}</span></div><div class="panel-body">${avisos.map(([i,c,t])=>`<div class="pp-aviso"><span style="color:var(--${c})">${i}</span><span>${t}</span></div>`).join('')}</div></div>`:''}
        ${todo.length>1?`<div class="panel"><div class="panel-head"><h3>🗺️ Tu ruta en orden</h3><span class="pp-mute">${todo.length} pendiente${todo.length!==1?'s':''}</span></div><div class="panel-body pp-ruta">${rutaHTML}${todo.length>8?`<div class="pp-mute" style="padding:6px 2px">y ${todo.length-8} más…</div>`:''}</div></div>`:''}
      </div>
      <div class="pp-col">
        <div class="panel"><div class="panel-head"><h3>📌 Tus recordatorios</h3>${typeof tienePermiso==='function'&&tienePermiso('recordatorios')?`<button class="btn btn-ghost btn-sm" onclick="go('recordatorios')">Ver todos</button>`:''}</div><div class="panel-body">${recHTML}</div></div>
        <div class="panel"><div class="panel-head"><h3>🧾 Tu cuadre de hoy</h3><button class="btn btn-ghost btn-sm" onclick="go('misentregas')">Ver mi corte</button></div><div class="panel-body">${cuadreHTML}</div></div>
      </div>
    </div>
    <button class="btn btn-primary pp-abrir" onclick="go('misentregas')">🚚 Abrir mi ruta completa</button>`;
  _ppCargarCuadre(pid,hoy);
}
// Estado del cierre del cuadre de hoy (se consulta como mucho cada minuto).
let _ppCuadre=null;
async function _ppCargarCuadre(pid,dia){
  if(pid==null||typeof sb==='undefined')return;
  if(_ppCuadre&&_ppCuadre.dia===dia&&Date.now()-_ppCuadre.t<60000)return;
  const antes=JSON.stringify(_ppCuadre&&_ppCuadre.dia===dia?_ppCuadre.row:null);
  _ppCuadre={dia,t:Date.now(),row:_ppCuadre&&_ppCuadre.dia===dia?_ppCuadre.row:null};
  try{
    const {data,error}=await sb.from('cuadres_ruta').select('cerrado_por,cerrado_el,diferencia,resumen').eq('piloto_id',Number(pid)).eq('fecha',dia).maybeSingle();
    if(error)return;
    _ppCuadre.row=(data&&!_cuadreReabierto(data))?data:null; // reabierto = vuelve a estar abierto
    if(JSON.stringify(_ppCuadre.row)!==antes&&document.querySelector('#v-panel.modo-piloto.active'))renderPanelPiloto();
  }catch(e){}
}
function _ppRecHecho(id){
  if(typeof window.toggleHechoRecordatorio==='function')window.toggleHechoRecordatorio(id);
  const r=recordatorios.find(x=>x.id===id);
  if(r&&r.hecho)toast('✓ Recordatorio hecho',r.titulo);
  renderPanelPiloto();
}
window._ppRecHecho=_ppRecHecho;
window.renderPanelPiloto=renderPanelPiloto;

// =====================================================================
//  CUADRE DE REPARTIDORES — lo que cada uno tiene que entregar en el día
// =====================================================================
// Por repartidor y por día junta: efectivo y cheques cobrados (o su
// boleta), contraseñas de pago, facturas/notas firmadas (a crédito,
// parciales, préstamos), lo que regresa sin entregar y lo recogido en
// recolectas. Cada cosa se marca "✓ Recibido" en su propio registro, y al
// final se cierra el cuadre (tabla cuadres_ruta): quién lo recibió, el
// efectivo contado y la diferencia.
let _cuadreFecha=null, _cuadrePid='', _cuadresDia={}, _cuadresCargados=null;
function _cuadreNombres(pid){
  const s=new Set();
  (typeof usuarios!=='undefined'?usuarios:[]).filter(u=>String(u.pilotoId)===String(pid)).forEach(u=>s.add(u.nombre));
  const p=(pilotos||[]).find(x=>String(x.id)===String(pid)); if(p)s.add(p.nombre);
  return s;
}
// Lista de cosas que el repartidor pid tiene que entregar el día `dia`.
// Lo NO recibido de días anteriores se arrastra al cuadre de los días
// siguientes (con su fecha y días de atraso) hasta que logística lo marque.
// Arranca el 26-11-2026 (primer cuadre cerrado): lo de antes no se arrastra.
const CUADRE_ARRASTRE_DESDE='2026-11-26';
function _diasEntre(a,b){return Math.round((new Date(b+'T12:00:00')-new Date(a+'T12:00:00'))/864e5);}
// porRuta=true (la pantalla Cuadre, desde el 11-12-2026): SOLO lo de la ruta
// de ese día (lo que el piloto cobró/entregó ese día), aunque se cuadre al
// día siguiente. Sin porRuta (avisos del piloto): lo de ese día + lo de días
// anteriores que sigue sin entregar en bodega.
// ¿Puede recibir el cuadre (marcar, cerrar, reabrir, notas)? Logística
// (asignar pilotos), contabilidad (registra cobros) y admin. Antes solo
// logística/admin: Rodolfo (contabilidad) lo veía pero no podía cuadrar.
// Lo que quedó SIN RECIBIR de rutas anteriores (últimas 2 semanas) de un
// piloto. Se muestra dentro del cuadre del día en su propia sección (no se
// suma a los totales del día) para que no se pierda. Cada cosa sigue
// perteneciendo a su día de ruta (diaRuta).
function _cuadrePrevios(pid,dia){
  const out=[];
  for(let i=1;i<=14;i++){
    const d=new Date(dia+'T12:00:00');d.setDate(d.getDate()-i);
    const f=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
    if(f<CUADRE_ARRASTRE_DESDE)break;
    _cuadreItemsDia(pid,f).filter(x=>!x.recibido&&!x.bloqueado).forEach(x=>{x.diaRuta=f;x.atraso=_diasEntre(f,dia);out.push(x);});
  }
  return out;
}
// Busca una cosa del cuadre por su llave: en el día elegido o en lo pendiente
// de días anteriores.
function _cuadreBuscaItem(pid,key){
  return _cuadreItemsDia(pid,_cuadreFecha).find(x=>x.key===key)||_cuadrePrevios(pid,_cuadreFecha).find(x=>x.key===key)||null;
}
function canCuadre(){
  return currentRole==='admin'||(typeof canAsignarPiloto==='function'&&canAsignarPiloto())||(typeof canRegistrarAbono==='function'&&canRegistrarAbono());
}
window.canCuadre=canCuadre;
function _cuadreItemsDia(pid,dia){return _cuadreItems(pid,dia,true);}
window._cuadreItemsDia=_cuadreItemsDia;
function _cuadreItems(pid,dia,porRuta){
  const nombres=_cuadreNombres(pid); const items=[];
  const refDoc=d=>(d.serie&&d.numeroDte)?(d.serie+'-'+d.numeroDte):refPed(d);
  const enDia=f=>f&&fechaLocalDe(f)===dia;
  // ¿Es de un día anterior y sigue pendiente (o se recibió justo ese día)?
  const arrastra=porRuta?(()=>false):((f,rec)=>{if(!f)return false;const x=fechaLocalDe(f);return x<dia&&x>=CUADRE_ARRASTRE_DESDE&&(!rec||enDia(rec.fecha));});
  const delTxt=f=>{const x=fechaLocalDe(f);return x<dia?' · del '+fdate(x+'T12:00:00'):'';};
  // Dinero: cobros del día + los de antes que siguen sin entregar/depositar.
  (cobrosRuta||[]).filter(c=>nombres.has(c.piloto)&&(porRuta?enDia(c.fecha):(enDia(c.fecha)||enDia(c.recibidoFecha)||['cobrado','depositado'].includes(c.estado)))).forEach(c=>{
    const ok=['recibido','procesado'].includes(c.estado);
    items.push({grupo:c.modo==='cheque'?'cheque':'efectivo',key:'c'+c.id,cobroId:c.id,monto:Number(c.monto)||0,
      titulo:(c.modo==='cheque'?'Cheque '+(c.cheque||'')+(c.banco?' ('+c.banco+')':''):'Efectivo')+' · '+c.docNum,
      sub:c.cliente+' · recibo '+(c.noRecibo||'—')+(c.noBoleta?' · boleta '+c.noBoleta:' · sin boleta')+(!enDia(c.fecha)?' · del '+fdate(c.fecha):''),
      estado:{cobrado:'Por depositar',depositado:'Depositado (con boleta)',recibido:'Recibido',procesado:'Procesado por contabilidad'}[c.estado]||c.estado,
      recibido:ok,bloqueado:c.estado==='procesado',fisico:c.modo!=='cheque'&&!c.noBoleta,enMano:!c.noBoleta,desde:fechaLocalDe(c.fecha),docRef:c.docId});
  });
  (documentos||[]).forEach(d=>{
    const ei=d.entregaInfo; if(!ei)return;
    const cli=d.clienteComercial||d.clienteNombre||'';
    if(d.estadoEntrega==='entregado'&&(enDia(ei.fecha)||arrastra(ei.fecha,ei.cuadreRec))&&nombres.has(ei.piloto)){
      const g={contrasena:'contrasena',credito:'firmada',prestamo:'firmada',pagada:'firmada'}[ei.modoPago];
      if(g)items.push({grupo:g,key:'d'+d.id,docId:d.id,where:'final',titulo:(g==='contrasena'?'Contraseña '+(ei.contrasena||''):(ei.modoPago==='prestamo'?'Nota de préstamo firmada':(ei.modoPago==='pagada'?'Factura firmada (ya pagada)':'Factura firmada (crédito)')))+' · '+refDoc(d),sub:cli+(ei.recibe?' · recibió '+ei.recibe:'')+delTxt(ei.fecha),recibido:!!ei.cuadreRec,desde:fechaLocalDe(ei.fecha)});
    }
    (Array.isArray(ei.parciales)?ei.parciales:[]).forEach((p,i)=>{
      if((enDia(p.fecha)||arrastra(p.fecha,p.cuadreRec))&&nombres.has(p.piloto))items.push({grupo:'firmada',key:'p'+d.id+'_'+i,docId:d.id,where:'parcial',idx:i,titulo:'Copia firmada (entrega parcial) · '+refDoc(d),sub:cli+(p.recibe?' · recibió '+p.recibe:'')+delTxt(p.fecha),recibido:!!p.cuadreRec,desde:fechaLocalDe(p.fecha)});
    });
    (Array.isArray(ei.intentos)?ei.intentos:[]).forEach((x,i)=>{
      if((enDia(x.fecha)||arrastra(x.fecha,x.cuadreRec))&&nombres.has(x.piloto))items.push({grupo:'regresa',key:'i'+d.id+'_'+i,docId:d.id,where:'intento',idx:i,titulo:'Regresa sin entregar · '+refDoc(d),sub:cli+' · '+(x.motivo||'')+(x.comentario?' — '+x.comentario:'')+delTxt(x.fecha),recibido:!!x.cuadreRec,desde:fechaLocalDe(x.fecha)});
    });
  });
  (typeof paradasRuta!=='undefined'?paradasRuta:[]).forEach(p=>{
    const hi=p.hechaInfo||{};
    if(p.hecha&&p.motivo==='Recolecta'&&String(p.pilotoId)===String(pid)&&(enDia(p.hechaFecha)||arrastra(p.hechaFecha,hi.cuadreRec)))
      items.push({grupo:'recolecta',key:'r'+p.id,paradaId:p.id,titulo:'Lo recogido · '+p.titulo,sub:(hi.resultado||'')+delTxt(p.hechaFecha),recibido:!!hi.cuadreRec,desde:fechaLocalDe(p.hechaFecha)});
  });
  items.forEach(x=>{x.atraso=(!x.recibido&&x.desde&&x.desde<dia)?_diasEntre(x.desde,dia):0;});
  // Para mostrar: cliente arriba (lo que se reconoce rápido), y abajo qué es
  // y su referencia. Se separa del título/subtítulo ya armados.
  items.forEach(x=>{
    const t=String(x.titulo||'').split(' · '), sb=String(x.sub||'').split(' · ');
    if(x.grupo==='recolecta'){x.cli=t.slice(1).join(' · ');x.kind='Lo recogido';x.ref='';x.det=x.sub||'';}
    else{x.kind=t[0];x.ref=t.slice(1).join(' · ');x.cli=sb[0]||'';x.det=sb.slice(1).join(' · ');}
  });
  return items;
}
// Lo que un repartidor DEBE entregar en bodega de días anteriores (hoy).
// {n, dinero (efectivo/cheques sin boleta), docs, desde, dias, items}
function cuadreDeuda(pid){
  const hoy=fechaHoyGT();
  const its=_cuadreItems(pid,hoy).filter(x=>x.atraso>0);
  if(!its.length)return null;
  const desde=its.map(x=>x.desde).sort()[0];
  const dinero=its.filter(x=>(x.grupo==='efectivo'||x.grupo==='cheque')&&x.enMano).reduce((s,x)=>s+(x.monto||0),0);
  return {n:its.length,dinero:Math.round(dinero*100)/100,docs:its.filter(x=>x.grupo!=='efectivo'&&x.grupo!=='cheque').length,
    cobrosConBoleta:its.filter(x=>(x.grupo==='efectivo'||x.grupo==='cheque')&&!x.enMano).length,desde,dias:_diasEntre(desde,hoy),items:its};
}
window.cuadreDeuda=cuadreDeuda;
function _haceDias(n){return n===1?'hace 1 día':'hace '+n+' días';}
// Texto corto de la deuda: "Q620 en efectivo/cheques · 2 documentos · 1 cobro sin confirmar"
function cuadreDeudaTxt(dd){
  const p=[];
  if(dd.dinero)p.push(money(dd.dinero)+' en efectivo/cheques');
  if(dd.docs)p.push(dd.docs+' documento'+(dd.docs!==1?'s':'')+' (contraseñas, firmados…)');
  if(dd.cobrosConBoleta)p.push(dd.cobrosConBoleta+' cobro'+(dd.cobrosConBoleta!==1?'s':'')+' con boleta sin confirmar');
  return p.join(' · ');
}
window.cuadreDeudaTxt=cuadreDeudaTxt;
// Aviso rojo para el repartidor (Mis entregas y su panel). '' si no debe nada.
function cuadreDeudaAvisoHTML(pid,propia){
  const dd=pid!=null?cuadreDeuda(pid):null; if(!dd)return '';
  const lista=dd.items.slice(0,6).map(x=>`<li>${escHtml(x.titulo)} <span style="opacity:.8">· del ${fdate(x.desde+'T12:00:00')}</span>${x.monto?' · <b>'+money(x.monto)+'</b>':''}</li>`).join('')+(dd.items.length>6?`<li>… y ${dd.items.length-6} más</li>`:'');
  return `<div class="note n-danger" style="margin-bottom:14px;align-items:flex-start"><span><b>${propia?'Tenés pendiente de entregar en bodega':'Pendiente de entregar en bodega'}</b> desde el ${fdate(dd.desde+'T12:00:00')} (${_haceDias(dd.dias)}): ${escHtml(cuadreDeudaTxt(dd))}.
    <ul style="margin:6px 0 0 16px;padding:0;font-size:12.5px">${lista}</ul></span></div>`;
}
window.cuadreDeudaAvisoHTML=cuadreDeudaAvisoHTML;
const _CUADRE_GRUPOS=[['efectivo','💵 Efectivo'],['cheque','🏦 Cheques'],['contrasena','📄 Contraseñas de pago'],['firmada','✍️ Documentos firmados'],['regresa','↩️ Regresa sin entregar'],['recolecta','📦 Recolectas (lo recogido)']];
async function _cuadreCargar(dia){
  if(_cuadresCargados===dia)return;
  _cuadresCargados=dia; _cuadresDia={};
  try{
    const {data,error}=await sb.from('cuadres_ruta').select('*').eq('fecha',dia);
    if(error){_cuadresDia={_sinTabla:true};}
    else (data||[]).forEach(r=>{_cuadresDia[String(r.piloto_id)]=r;});
  }catch(e){_cuadresDia={_sinTabla:true};}
  await _cqNotasCargar(dia);
}
// ── Notas del cuadre (tabla cuadre_notas) ──
// Por cosa (item_key, la acompaña si pasa al día siguiente) y general del
// repartidor ese día (item_key ''). Se leen las de los últimos 60 días.
let _cqNotas={item:{},gen:{}};
async function _cqNotasCargar(dia){
  _cqNotas={item:{},gen:{}};
  try{
    const d=new Date(dia+'T12:00:00');d.setDate(d.getDate()-60);
    const desde=d.toISOString().slice(0,10);
    const {data,error}=await sb.from('cuadre_notas').select('*').gte('fecha',desde).lte('fecha',dia);
    if(error)return;
    (data||[]).forEach(n=>{
      if(n.item_key)_cqNotas.item[n.piloto_id+'|'+n.item_key]=n;
      else _cqNotas.gen[n.piloto_id+'|'+String(n.fecha).slice(0,10)]=n;
    });
  }catch(e){}
}
async function _cqNotaGuardar(pid,fecha,key,texto){
  const k=key||'';
  const mapa=k?_cqNotas.item:_cqNotas.gen, id=k?(pid+'|'+k):(pid+'|'+fecha);
  const prev=mapa[id];
  const row={piloto_id:Number(pid),fecha,item_key:k,nota:texto,por:currentUser,el:new Date().toISOString()};
  try{
    let r;
    if(prev&&prev.id){
      if(!texto)r=await sb.from('cuadre_notas').delete().eq('id',prev.id);
      else r=await sb.from('cuadre_notas').update({nota:texto,por:currentUser,el:row.el}).eq('id',prev.id).select().single();
    }else{
      if(!texto)return true;
      r=await sb.from('cuadre_notas').insert(row).select().single();
      if(r.error&&r.error.code==='23505'){ // otra persona la creó recién: se actualiza esa
        let q=sb.from('cuadre_notas').select('id').eq('piloto_id',row.piloto_id).eq('item_key',k); if(!k)q=q.eq('fecha',fecha);
        const ya=await q.limit(1); const yid=ya.data&&ya.data[0]&&ya.data[0].id;
        if(yid)r=await sb.from('cuadre_notas').update({nota:texto,por:currentUser,el:row.el}).eq('id',yid).select().single();
      }
    }
    if(r&&r.error){console.error('Nota del cuadre no guardada:',r.error);return false;}
    if(!texto)delete mapa[id]; else mapa[id]=(r&&r.data)||Object.assign({},prev||{},row);
    return true;
  }catch(e){console.error('Nota del cuadre no guardada:',e);return false;}
}
// Nota por cosa: ventanita para escribirla / cambiarla / borrarla.
function _cqNotaItem(pid,key){
  const it=_cuadreBuscaItem(pid,key); if(!it)return;
  const n=_cqNotas.item[pid+'|'+key];
  openMod('📝 Nota · '+(it.cli||it.titulo),
    `<p style="font-size:12px;color:var(--muted);margin:0 0 10px">${escHtml([it.kind,it.ref].filter(Boolean).join(' · '))}${it.monto?' · '+money(it.monto):''}</p>
     <textarea id="cqn-txt" rows="3" style="resize:vertical" placeholder="Ej. el cheque viene sin firma · la contraseña está mojada, pedir copia">${escHtml(n?n.nota:'')}</textarea>
     ${n?`<div style="font-size:11px;color:var(--muted-2);margin-top:6px">Última vez: ${escHtml(n.por||'')} · ${escHtml(fdatehora(n.el))}</div>`:''}
     <div class="note n-danger" id="cqn-err" style="display:none;margin:10px 0 0"><span></span></div>`,
    async()=>{
      const t=($('#cqn-txt').value||'').trim();
      const ok=await _cqNotaGuardar(pid,_cuadreFecha,key,t);
      if(!ok){const e=$('#cqn-err');e.style.display='flex';e.querySelector('span').textContent='No se pudo guardar la nota. Revisá tu conexión.';return;}
      logAudit(t?'Cuadre: nota':'Cuadre: nota borrada',(it.cli||'')+' · '+(it.ref||it.kind||'')+(t?' · '+t:''));
      closeMod();renderCuadre();
    });
  const b=$('#m-save');if(b)b.textContent=n?'Guardar nota':'Agregar nota';
  setTimeout(()=>{const t=$('#cqn-txt');if(t){t.focus();t.setSelectionRange(t.value.length,t.value.length);}},60);
}
// Nota general del cuadre: se guarda sola al dejar de escribir.
let _cqNotaGenT=null;
function _cqNotaGenInput(pid){
  const st=document.getElementById('cq-nota-st'); if(st){st.textContent='Guardando…';st.className='cq2-nota-st';}
  clearTimeout(_cqNotaGenT);
  _cqNotaGenT=setTimeout(async()=>{
    const t=((document.getElementById('cq-nota')||{}).value||'').trim();
    const ok=await _cqNotaGuardar(pid,_cuadreFecha,'',t);
    const st2=document.getElementById('cq-nota-st');
    if(st2){st2.textContent=ok?'✓ Guardada':'⚠ No se guardó';st2.className='cq2-nota-st '+(ok?'ok':'bad');}
  },900);
}
Object.assign(window,{_cqNotaItem,_cqNotaGenInput});
// Día que abre el Cuadre: el último día de ruta ANTES de hoy que tuvo algo
// (el cuadre se hace en la mañana con la ruta de ayer; el lunes, la del sábado).
function _cuadreDiaDefecto(){
  const hoy=fechaHoyGT();
  const ids=_cuadreRepIds();
  for(let i=1;i<=7;i++){
    const d=new Date(hoy+'T12:00:00');d.setDate(d.getDate()-i);
    const f=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
    if(ids.some(id=>_cuadreItemsDia(id,f).length))return f;
  }
  const d=new Date(hoy+'T12:00:00');d.setDate(d.getDate()-1);
  return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
}
function _cuadreRepIds(){
  const ids=(typeof repartidores==='function'?repartidores():[]).map(r=>String(r.pilotoId!=null?r.pilotoId:r.id));
  (pilotos||[]).forEach(p=>{if(!ids.includes(String(p.id)))ids.push(String(p.id));});
  return ids;
}
// Días anteriores (últimas 2 semanas) que todavía tienen cosas sin recibir.
function _cuadreDiasPendientes(diaActual){
  const hoy=fechaHoyGT(), ids=_cuadreRepIds(), out=[];
  for(let i=1;i<=14;i++){
    const d=new Date(hoy+'T12:00:00');d.setDate(d.getDate()-i);
    const f=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
    if(f<CUADRE_ARRASTRE_DESDE||f===diaActual)continue;
    const n=ids.reduce((s,id)=>s+_cuadreItemsDia(id,f).filter(x=>!x.recibido).length,0);
    if(n)out.push({f,n});
  }
  return out;
}
async function renderCuadre(){
  const box=document.getElementById('cuadre-body'); if(!box)return;
  if(!_cuadreFecha)_cuadreFecha=_cuadreDiaDefecto();
  const dia=_cuadreFecha;
  await _cuadreCargar(dia);
  // Repartidores con algo que cuadrar ese día (o con un cuadre ya cerrado).
  const reps=(typeof repartidores==='function'?repartidores():[]).map(r=>({id:r.pilotoId!=null?r.pilotoId:r.id,nombre:r.nombre}));
  (pilotos||[]).forEach(p=>{if(!reps.some(r=>String(r.id)===String(p.id)))reps.push({id:p.id,nombre:p.nombre});});
  const filas=reps.map(r=>{const it=_cuadreItemsDia(r.id,dia);const _pv=_cuadrePrevios(r.id,dia).length;const row=_cuadresDia[String(r.id)]||null;return {...r,items:it,prev:_pv,pend:it.filter(x=>!x.recibido).length,row,cerrado:(row&&!_cuadreReabierto(row))?row:null};})
    .filter(r=>r.items.length||r.row||r.prev).sort((a,b)=>a.nombre.localeCompare(b.nombre,'es'));
  if(_cuadrePid&&!filas.some(r=>String(r.id)===String(_cuadrePid)))_cuadrePid='';
  if(!_cuadrePid&&filas.length)_cuadrePid=String(filas[0].id);
  const sel=filas.find(r=>String(r.id)===String(_cuadrePid));
  const _ini=n=>String(n||'').split(/\s+/).filter(Boolean).slice(0,2).map(w=>w[0]).join('').toUpperCase();
  const _efMano=its=>its.filter(x=>x.grupo==='efectivo'&&x.fisico).reduce((s,x)=>s+x.monto,0);
  const tarjeta=r=>{
    const tot=r.items.length, rec=tot-r.pend, pct=tot?Math.round(rec/tot*100):100;
    const at=r.items.filter(x=>x.atraso>0), veh=vehiculoDe(r.id,dia), ef=_efMano(r.items.filter(x=>!x.recibido));
    const est=r.cerrado?['ok','✓ Cuadrado']:(r.pend?['warn',r.pend+' pendiente'+(r.pend!==1?'s':'')]:['info','Listo para cerrar']);
    return `<button class="cq2-rep${String(r.id)===String(_cuadrePid)?' on':''}${r.cerrado?' cerr':''}" onclick="_cuadreVer('${r.id}')">
      <span class="cq2-av">${escHtml(_ini(r.nombre))}</span>
      <span class="cq2-rep-b">
        <span class="cq2-rep-n">${escHtml(r.nombre)}</span>
        <span class="cq2-rep-m">${veh?'🚐 '+escHtml(veh)+' · ':''}${rec} de ${tot} recibido</span>
        ${ef>0.001?`<span class="cq2-rep-m">💵 Debe entregar <b>${money(ef)}</b></span>`:''}
        <span class="cq2-bar"><i style="width:${pct}%"></i></span>
        <span class="cq2-rep-chips"><span class="cq2-chip ${est[0]}">${est[1]}</span>${at.length?`<span class="cq2-chip bad">⚠ ${at.length} atrasado${at.length!==1?'s':''}</span>`:''}${r.prev?`<span class="cq2-chip bad">⏪ ${r.prev} de días anteriores</span>`:''}</span>
      </span></button>`;
  };
  let detalle='<div class="empty" style="padding:40px 16px">No hay nada que cuadrar ese día.</div>';
  if(sel){
    const its=sel.items;
    const esperadoEf=_efMano(its);
    const totCob=its.filter(x=>x.grupo==='efectivo'||x.grupo==='cheque').reduce((s,x)=>s+x.monto,0);
    const cerr=sel.cerrado;
    const puede=canCuadre();
    const pend=its.filter(x=>!x.recibido).length, rec=its.length-pend, pct=its.length?Math.round(rec/its.length*100):100;
    const ch=its.filter(x=>x.grupo==='cheque'), docsN=its.filter(x=>['contrasena','firmada','regresa','recolecta'].includes(x.grupo));
    const kpi=(lbl,val,sub,cls)=>`<div class="cq2-kpi${cls?' '+cls:''}"><div class="cq2-kpi-l">${lbl}</div><div class="cq2-kpi-v">${val}</div><div class="cq2-kpi-s">${sub||''}</div></div>`;
    const kpis=`<div class="cq2-kpis">
      ${kpi('💵 Efectivo en mano',money(esperadoEf),'lo que tiene que entregar')}
      ${kpi('🏦 Cheques',money(ch.reduce((s,x)=>s+x.monto,0)),ch.length+' cheque'+(ch.length!==1?'s':''))}
      ${kpi('📄 Documentos',docsN.length,'contraseñas, firmados, regresos')}
      <div class="cq2-kpi prog"><div class="cq2-kpi-l">✓ Recibido</div><div class="cq2-kpi-v">${rec}<small> de ${its.length}</small></div><div class="cq2-bar big"><i style="width:${pct}%"></i></div></div>
    </div>`;
    const soloP=!!window._cuadreSoloPend;
    const fila=(x,previo)=>{
      // Cerrado: lo ya recibido queda fijo, pero lo que el piloto trae tarde
      // (ej. una contraseña al día siguiente) se puede marcar sin reabrir.
      const dis=(!puede||x.bloqueado||(!previo&&cerr&&x.recibido));
      const kind=(x.grupo==='efectivo'&&x.kind==='Efectivo')?'':x.kind;
      const linea2=[kind,x.ref,x.det].filter(Boolean).join(' · ');
      const chipE=x.estado?`<span class="cq2-est">${escHtml(x.estado)}</span>`:'';
      return `<label class="cq2-it${x.recibido?' ok':''}${x.atraso&&!x.recibido?' late cq-atras':''}${dis?' dis':''}">
        <input type="checkbox" ${x.recibido?'checked':''} ${dis?'disabled':''} onchange="_cuadreMarcar('${x.key}',this.checked)"><span class="cq2-ck"></span>
        <span class="cq2-it-b">
          <span class="cq2-it-c">${escHtml(x.cli||x.titulo)}</span>
          <span class="cq2-it-d">${escHtml(linea2)}${x.atraso&&!x.recibido?` · <b class="cq2-late">⚠ atrasado, ${_haceDias(x.atraso)}</b>`:''}</span>
          ${(()=>{const dd=documentos.find(z=>z.id===(x.docId!=null?x.docId:x.docRef));const t=dd&&typeof correccionesTxt==='function'?correccionesTxt(dd.entregaInfo):'';return t?`<span class="cq2-corr">✏️ ${escHtml(t)}</span>`:'';})()}
          ${(()=>{const n=_cqNotas.item[sel.id+'|'+x.key];return n&&n.nota?`<span class="cq2-nota-it" onclick="event.preventDefault();event.stopPropagation();_cqNotaItem('${sel.id}','${x.key}')">📝 ${escHtml(n.nota)} <em>· ${escHtml(n.por||'')}</em></span>`:'';})()}
        </span>
        <span class="cq2-it-r">${x.monto?`<b class="num">${money(x.monto)}</b>`:''}${chipE}</span>
        <span class="cq2-it-a">${puede&&!_cqNotas.item[sel.id+'|'+x.key]?`<button type="button" class="cq2-ic" title="Agregar una nota a esta entrega" onclick="event.preventDefault();event.stopPropagation();_cqNotaItem('${sel.id}','${x.key}')">📝</button>`:''}${x.grupo==='contrasena'&&x.docId&&puede?`<button type="button" class="cq2-ic" title="Corregir el número de contraseña o la fecha de pago" onclick="event.preventDefault();event.stopPropagation();_cqEditContra(${x.docId})">✏️</button>`:''}${x.grupo==='contrasena'&&x.docId?_cqRecContraBtn(x.docId):''}${(!x.recibido&&typeof openRecordatorio==='function')?`<button type="button" class="cq2-ic" title="Crear un recordatorio de esto (quedó pendiente)" onclick="event.preventDefault();event.stopPropagation();_cuadreRecordatorio('${sel.id}','${x.key}')">📌</button>`:''}</span>
      </label>`;
    };
    const grupos=_CUADRE_GRUPOS.map(([g,lbl])=>{const xs=its.filter(x=>x.grupo===g); if(!xs.length)return '';
      const r=xs.filter(x=>x.recibido).length, pendG=xs.filter(x=>!x.recibido&&!x.bloqueado);
      const vis=soloP?xs.filter(x=>!x.recibido):xs;
      const tot=(g==='efectivo'||g==='cheque')?`<span class="cq2-gt num">${money(xs.reduce((s,x)=>s+x.monto,0))}</span>`:'';
      return `<div class="cq2-g">
        <div class="cq2-gh"><span class="cq2-gl">${lbl}</span><span class="cq2-gc${r===xs.length?' ok':''}">${r}/${xs.length}</span>${tot}
          ${(puede&&pendG.length>1)?`<button type="button" class="cq2-all" onclick="_cuadreMarcarGrupo('${g}')">✓ Marcar todo</button>`:''}</div>
        ${vis.length?vis.map(x=>fila(x)).join(''):`<div class="cq2-g-ok">✓ Todo recibido</div>`}
      </div>`;}).join('');
    // Pendiente de días anteriores (no suma a los totales del día).
    const prev=_cuadrePrevios(sel.id,dia);
    const prevHTML=prev.length?`<div class="cq2-g cq2-prev">
        <div class="cq2-gh"><span class="cq2-gl">⏪ Pendiente de días anteriores</span><span class="cq2-gc">${prev.length}</span>
          <span class="cq2-prev-s">de su ruta del ${[...new Set(prev.map(x=>fdate(x.diaRuta+'T12:00:00').slice(0,5)))].join(', ')} · no suma a hoy</span></div>
        ${prev.map(x=>fila(Object.assign({},x,{det:'Ruta del '+fdate(x.diaRuta+'T12:00:00').slice(0,5)+(x.det?' · '+x.det:'')}),true)).join('')}
      </div>`:'';
    const veh=vehiculoDe(sel.id,dia);
    detalle=`<div class="cq2-head">
        <span class="cq2-av big">${escHtml(_ini(sel.nombre))}</span>
        <div style="flex:1;min-width:0"><div class="cq2-h1">${escHtml(sel.nombre)}</div>
          <div class="cq2-h2">${fdate(dia+'T12:00:00')}${veh?' · 🚐 '+escHtml(veh):''} · ${its.length} cosa${its.length!==1?'s':''} · cobrado ${money(totCob)}</div></div>
        ${cerr?'<span class="cq2-chip ok lg">✓ Cuadrado</span>':(pend?`<span class="cq2-chip warn lg">${pend} pendiente${pend!==1?'s':''}</span>`:'<span class="cq2-chip info lg">Listo para cerrar</span>')}
      </div>
      <div class="cq2-body">
        ${cerr?`<div class="note n-ok" style="margin:0 0 12px"><span>✓ Cuadre cerrado por <b>${escHtml(cerr.cerrado_por||'')}</b> el ${escHtml(fdatehora(cerr.cerrado_el))}${cerr.efectivo_contado!=null?` · efectivo contado ${money(cerr.efectivo_contado)}`:''}${Number(cerr.diferencia)?` · <b style="color:var(--danger)">${Number(cerr.diferencia)>0?'sobraron':'faltaron'} ${money(Math.abs(cerr.diferencia))}</b>`:' · cuadró'}${cerr.nota?' · '+escHtml(cerr.nota):''}${(()=>{const ra=(cerr.resumen&&Array.isArray(cerr.resumen.reaperturas))?cerr.resumen.reaperturas:[];if(!ra.length)return '';const u=ra[ra.length-1];return `<br><span style="font-size:12px">↺ Se reabrió ${ra.length===1?'1 vez':ra.length+' veces'} · la última, ${escHtml(u.por||'')}: ${escHtml(u.motivo||'')}${u.antes&&Number(u.antes.diferencia)?` (antes ${Number(u.antes.diferencia)>0?'sobraban':'faltaban'} ${money(Math.abs(u.antes.diferencia))})`:''}</span>`;})()}</span></div>`:''}
        ${cerr&&puede?`<div style="margin:-4px 0 12px"><button class="btn btn-ghost btn-sm" onclick="reabrirCuadre('${sel.id}')" title="Volver a abrir el cuadre para corregir lo marcado o el efectivo contado">↺ Reabrir cuadre</button></div>`:''}
        ${(!cerr&&sel.row&&_cuadreReabierto(sel.row))?(()=>{const ra=sel.row.resumen.reabierto;return `<div class="note n-warn" style="margin:0 0 12px"><span>↺ Cuadre <b>reabierto</b> por <b>${escHtml(ra.por||'')}</b> el ${escHtml(fdatehora(ra.fecha))} · motivo: ${escHtml(ra.motivo||'')}<br><span style="font-size:12px">Antes lo había cerrado ${escHtml(ra.antes?.cerrado_por||'')}${ra.antes&&Number(ra.antes.diferencia)?` (${Number(ra.antes.diferencia)>0?'sobraron':'faltaron'} ${money(Math.abs(ra.antes.diferencia))})`:' (cuadró)'}. Corregí lo que haga falta y cerralo de nuevo.</span></span></div>`;})():''}
        ${(()=>{const ng=_cqNotas.gen[sel.id+'|'+dia];const txt=ng?ng.nota:((cerr&&cerr.nota)||'');
          if(cerr||!puede)return txt?`<div class="cq2-nota-gen ro"><div class="cq2-nota-h">📝 Nota del cuadre</div><div>${escHtml(txt)}</div>${ng?`<div class="cq2-nota-st">${escHtml(ng.por||'')} · ${escHtml(fdatehora(ng.el))}</div>`:''}</div>`:'';
          return `<div class="cq2-nota-gen"><div class="cq2-nota-h">📝 Nota del cuadre <span id="cq-nota-st" class="cq2-nota-st">${ng?'✓ Guardada · '+escHtml(ng.por||''):'se guarda sola'}</span></div>
            <textarea id="cq-nota" rows="2" placeholder="Comentarios generales de este cuadre. Ej. llegó a las 7 pm, faltó la boleta de BI" oninput="_cqNotaGenInput('${sel.id}')">${escHtml(txt)}</textarea></div>`;})()}
        ${kpis}
        ${its.length?`<div class="cq2-filtro"><button type="button" class="${soloP?'':'on'}" onclick="_cuadreFiltro(false)">Todo (${its.length})</button><button type="button" class="${soloP?'on':''}" onclick="_cuadreFiltro(true)">Pendientes (${pend})</button></div>`:''}
        ${prevHTML}
        ${grupos||(prev.length?'':'<div class="empty">Nada que entregar.</div>')}
        ${_cuadresDia._sinTabla?'<div class="note" style="margin-top:10px"><span>El cierre del cuadre todavía no se puede guardar: falta activar la tabla en la base. Lo marcado como recibido sí se guarda.</span></div>':''}
      </div>
      ${(!cerr&&puede&&its.length)?`<div class="cq2-pie">
        <div class="cq2-pie-ef"><label>Efectivo que entrega (contado)</label>
          <div class="cq2-pie-row"><input type="number" step="0.01" id="cq-contado" value="${esperadoEf.toFixed(2)}" oninput="_cuadreDif(${esperadoEf})"><span id="cq-dif" class="cq2-dif"></span></div>
          <div class="cq2-pie-s">Esperado en mano: <b>${money(esperadoEf)}</b></div></div>
        <div class="cq2-pie-nota"><button type="button" class="btn btn-ghost btn-sm" title="Crear un recordatorio con la nota del cuadre" onclick="_cuadreRecordatorio('${sel.id}')">📌 Recordatorio</button></div>
        <button class="btn btn-primary cq2-cerrar" onclick="cerrarCuadre('${sel.id}')">✓ Cerrar cuadre${pend?`<small>${pend} sin marcar</small>`:''}</button>
      </div>`:''}`;
  }
  const _diaMas=n=>{const d=new Date(dia+'T12:00:00');d.setDate(d.getDate()+n);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
  const nPend=filas.reduce((s,r)=>s+(r.cerrado?0:r.pend),0), nCerr=filas.filter(r=>r.cerrado).length;
  box.innerHTML=`<div class="cq2-top">
      <div class="cq2-dia"><button type="button" class="btn btn-ghost btn-sm" onclick="_cuadreDia('${_diaMas(-1)}')" title="Día anterior">‹</button>
        <input type="date" value="${dia}" onchange="_cuadreDia(this.value)">
        <button type="button" class="btn btn-ghost btn-sm" onclick="_cuadreDia('${_diaMas(1)}')" title="Día siguiente">›</button>
        ${dia!==fechaHoyGT()?`<button type="button" class="btn btn-ghost btn-sm" onclick="_cuadreDia(fechaHoyGT())">Hoy</button>`:''}</div>
      <div class="cq2-ruta">${dia===fechaHoyGT()?'Ruta de <b>hoy</b>':'Ruta del <b>'+(()=>{const d=new Date(dia+'T12:00:00');return d.toLocaleDateString('es-GT',{weekday:'long',day:'numeric',month:'long'});})()+'</b>'} · lo que cada piloto cobró y entregó ese día</div>
      <div class="cq2-top-r">${filas.length?`<span><b>${filas.length}</b> repartidor${filas.length!==1?'es':''}</span><span><b>${nCerr}</b> cuadrado${nCerr!==1?'s':''}</span><span><b>${nPend}</b> cosa${nPend!==1?'s':''} pendiente${nPend!==1?'s':''}</span>`:''}</div>
    </div>
    ${(()=>{const pd=_cuadreDiasPendientes(dia);return pd.length?`<div class="cq2-pend">⚠ Quedan cosas sin recibir de otros días: ${pd.map(x=>`<button type="button" onclick="_cuadreDia('${x.f}')">${fdate(x.f+'T12:00:00')} · ${x.n}</button>`).join('')}</div>`:'';})()}
    <div class="cq2-wrap">
      <div class="cq2-lista">${filas.length?filas.map(tarjeta).join(''):'<div class="empty">Ningún repartidor tiene nada que cuadrar ese día.</div>'}</div>
      <div class="panel cq2-det">${detalle}</div>
    </div>`;
  if(document.getElementById('cq-contado'))_cuadreDif(sel?sel.items.filter(x=>x.grupo==='efectivo'&&x.fisico).reduce((s,x)=>s+x.monto,0):0);
}
window.renderCuadre=renderCuadre;
function _cuadreVer(pid){_cuadrePid=String(pid);renderCuadre();}
function _cuadreDia(v){_cuadreFecha=v||fechaHoyGT();_cuadresCargados=null;renderCuadre();}
function _cuadreDif(esp){const i=document.getElementById('cq-contado'),o=document.getElementById('cq-dif');if(!i||!o)return;const d=Math.round(((Number(i.value)||0)-esp)*100)/100;o.className='cq2-dif '+(d===0?'ok':'bad');o.innerHTML=d===0?'✓ Cuadra':`${d>0?'Sobran':'Faltan'} ${money(Math.abs(d))}`;}
// Ver todo o solo lo pendiente del repartidor elegido.
function _cuadreFiltro(soloPend){window._cuadreSoloPend=!!soloPend;renderCuadre();}
// Marcar recibidas todas las cosas pendientes de un grupo (ej. todas las facturas firmadas).
function _cuadreMarcarGrupo(g){
  const its=_cuadreItemsDia(_cuadrePid,_cuadreFecha).filter(x=>x.grupo===g&&!x.recibido&&!x.bloqueado);
  its.forEach(x=>{try{_cuadreMarcar(x.key,true);}catch(e){console.warn(e);}});
}
Object.assign(window,{_cuadreVer,_cuadreDia,_cuadreDif,_cuadreFiltro,_cuadreMarcarGrupo});
// Marcar / desmarcar una cosa como recibida (se guarda en su registro).
function _cuadreMarcar(key,on){
  if(!canCuadre()){toast('Sin permiso','Solo logística o contabilidad reciben el cuadre',true);renderCuadre();return;}
  const it=_cuadreBuscaItem(_cuadrePid,key); if(!it)return;
  const marca=on?{por:currentUser,fecha:new Date().toISOString()}:undefined;
  if(it.cobroId!=null){
    const c=cobrosRuta.find(x=>x.id===it.cobroId); if(!c||c.estado==='procesado')return;
    if(on){c.estado='recibido';c.recibidoPor=currentUser;c.recibidoFecha=new Date().toISOString();}
    else{c.estado=c.noBoleta?'depositado':'cobrado';c.recibidoPor=null;c.recibidoFecha=null;}
    logAudit(on?'Cuadre: cobro recibido':'Cuadre: cobro desmarcado',c.docNum+' · '+c.cliente+' · '+money(c.monto)+(c.noBoleta?' · boleta '+c.noBoleta:' · en efectivo/cheque físico'));
    if(typeof guardarCobroRuta==='function')guardarCobroRuta(c);
  }else if(it.docId!=null){
    const d=documentos.find(x=>x.id===it.docId); if(!d||!d.entregaInfo)return;
    const ei=d.entregaInfo;
    const obj=it.where==='final'?ei:(it.where==='parcial'?(ei.parciales||[])[it.idx]:(ei.intentos||[])[it.idx]); if(!obj)return;
    if(on)obj.cuadreRec=marca; else delete obj.cuadreRec;
    logAudit(on?'Cuadre: recibido':'Cuadre: desmarcado',it.titulo+' · '+(d.clienteComercial||d.clienteNombre||''));
    if(typeof guardarDocumento==='function')guardarDocumento(d);
  }else if(it.paradaId!=null){
    const p=paradasRuta.find(x=>x.id===it.paradaId); if(!p)return;
    p.hechaInfo=p.hechaInfo||{}; if(on)p.hechaInfo.cuadreRec=marca; else delete p.hechaInfo.cuadreRec;
    logAudit(on?'Cuadre: recibido':'Cuadre: desmarcado',it.titulo);
    if(typeof guardarParadaRuta==='function')guardarParadaRuta(p);
  }
  renderCuadre();
}
window._cuadreMarcar=_cuadreMarcar;
// Recordatorio desde el Cuadre: de una cosa sin entregar (📌 en la fila) o con
// la nota del cierre. Sale con el repartidor y el día, para mañana, asignado a
// quien está cuadrando (se puede cambiar en la ventana).
// ── Contraseñas en el cuadre: recordar COBRAR en la fecha de pago ──
// Cuando el repartidor trae una contraseña de pago, al cuadrar se agenda un
// recordatorio (tipo "Contraseña de pago") para la fecha prometida, ligado a
// la factura. Si ya existe uno pendiente para esa factura, se muestra.
function _recContraDe(docId){
  return (typeof recordatorios!=='undefined'?recordatorios:[]).find(r=>r.tipo==='contrasena'&&Number(r.refId)===Number(docId)&&!r.hecho)||null;
}
function _cqRecContraBtn(docId){
  const r=_recContraDe(docId);
  if(r)return `<span class="badge b-ok" style="white-space:nowrap;font-size:10.5px" title="${escHtml(r.titulo||'')} · ${escHtml(r.asignadoA||'')}">🔔 ${r.fechaVencimiento?fdate(String(r.fechaVencimiento).slice(0,10)+'T12:00:00'):'Recordatorio'}</span>`;
  return `<button type="button" class="btn btn-ghost btn-sm" style="white-space:nowrap;color:var(--blue)" title="Agendar el cobro de esta contraseña en Recordatorios" onclick="event.preventDefault();event.stopPropagation();_cuadreRecContra(${docId})">🔔<span class="cq2-txt-m"> Recordar cobro</span></button>`;
}
// Corregir desde el Cuadre el No. de contraseña (y la fecha de pago) que el
// piloto anotó mal. Lo hace logística/contabilidad, aunque ya esté recibida.
// Queda en entregaInfo.correcciones (sale en el cuadre y el comprobante), en
// la auditoría, y se actualiza el recordatorio de cobro si ya existía.
function _cqEditContra(docId){
  if(!canCuadre()){toast('Sin permiso','Solo logística o contabilidad',true);return;}
  const d=documentos.find(x=>x.id===docId); if(!d||!d.entregaInfo)return;
  const ei=d.entregaInfo;
  const ref=d.serie?d.serie+'-'+d.numeroDte:(typeof refPed==='function'?refPed(d):'PED-'+padn(d.numero));
  openMod('✏️ Corregir contraseña · '+(d.clienteComercial||d.clienteNombre||''),
    `<p style="font-size:12.5px;color:var(--muted);margin:0 0 12px">Factura ${escHtml(ref)} · entregada por ${escHtml(ei.piloto||'')} ${escHtml(fdatehora(ei.fecha))}</p>
     <div class="row"><div><label>No. de contraseña</label><input id="cqc-n" value="${escHtml(ei.contrasena||'')}"></div><div><label>Fecha prometida de pago</label><input id="cqc-f" type="date" value="${escHtml(ei.fechaPromesa||'')}"></div></div>
     <div class="row"><div><label>Motivo <span style="font-weight:400;color:var(--muted-2)">(opcional)</span></label><input id="cqc-m" placeholder="Ej. el piloto anotó 3621 y la contraseña dice 3261"></div></div>
     <div class="note n-danger" id="cqc-err" style="display:none;margin:8px 0 0"><span></span></div>`,
    ()=>{
      const n=($('#cqc-n').value||'').trim(), f=$('#cqc-f').value||null, mot=($('#cqc-m').value||'').trim();
      const err=t=>{const e=$('#cqc-err');e.style.display='flex';e.querySelector('span').textContent=t;};
      if(!n)return err('Escribí el número de contraseña');
      const cambios=[];
      if(String(ei.contrasena||'')!==n)cambios.push({campo:'contrasena',antes:ei.contrasena||null,despues:n});
      if(String(ei.fechaPromesa||'')!==String(f||''))cambios.push({campo:'fechaPromesa',antes:ei.fechaPromesa||null,despues:f});
      if(!cambios.length)return err('No cambiaste nada');
      ei.contrasena=n; ei.fechaPromesa=f;
      ei.correcciones=(Array.isArray(ei.correcciones)?ei.correcciones:[]).concat([{fecha:new Date().toISOString(),por:currentUser,motivo:mot,cambios}]);
      if(typeof guardarDocumento==='function')guardarDocumento(d);
      // El recordatorio de cobro de esa contraseña (si ya se agendó) también se corrige.
      const r=_recContraDe(docId);
      if(r){r.titulo='Contraseña de pago No. '+n; if(f)r.fechaVencimiento=f; if(typeof guardarRecordatorio==='function')guardarRecordatorio(r);}
      const txt=cambios.map(x=>(x.campo==='contrasena'?'Contraseña':'Fecha de pago')+': '+(x.antes||'—')+' → '+(x.despues||'—')).join(' · ');
      logAudit('Contraseña corregida (cuadre)',ref+' · '+(d.clienteComercial||d.clienteNombre||'')+' · '+txt+(mot?' · motivo: '+mot:'')+(r?' · recordatorio actualizado':''));
      closeMod(); renderCuadre();
      toast('✏️ Contraseña corregida',txt);
    });
  const b=$('#m-save');if(b)b.textContent='Guardar corrección';
  setTimeout(()=>{const i=$('#cqc-n');if(i){i.focus();i.select();}},60);
}
window._cqEditContra=_cqEditContra;
function _cuadreRecContra(docId){
  const d=documentos.find(x=>x.id===docId);if(!d)return;
  if(_recContraDe(docId)){toast('Ya tiene recordatorio','Esta contraseña ya está agendada en Recordatorios');return;}
  const ei=d.entregaInfo||{};
  const ref=d.serie?(d.serie+'-'+d.numeroDte):(typeof refPed==='function'?refPed(d):'PED-'+padn(d.numero));
  const cli=d.clienteComercial||d.clienteNombre||'';
  const saldo=typeof arInfo==='function'?arInfo(d).saldo:Number(d.totales&&d.totales.total||0);
  const usr=(typeof usuarios!=='undefined'?usuarios:[]).filter(u=>u.activo!==false);
  // Por defecto a quien cobra (rol cobros/contabilidad); si no, quien cuadra.
  const cobrador=(usr.find(u=>u.rol==='cobros')||usr.find(u=>u.rol==='contabilidad')||{}).nombre||currentUser;
  const opts=usr.map(u=>`<option value="${escHtml(u.nombre)}"${u.nombre===cobrador?' selected':''}>${escHtml(u.nombre)}</option>`).join('');
  openMod('Recordar cobro de la contraseña',
    `<p style="font-size:12.5px;color:var(--muted);margin:0 0 12px"><b style="color:var(--ink)">${escHtml(cli)}</b> · Factura ${escHtml(ref)} · Saldo <b style="color:var(--ink)">${money(saldo)}</b>${ei.contrasena?' · Contraseña <b style="color:var(--ink)">'+escHtml(ei.contrasena)+'</b>':''}</p>
     <div class="row"><div><label>Fecha de pago</label><input id="cqrc-fecha" type="date" value="${escHtml(ei.fechaPromesa||'')}"></div><div><label>Asignar a</label><select id="cqrc-asig">${opts}</select></div></div>
     <div class="row"><div style="grid-column:1/-1"><label>Nota <span style="font-weight:400;color:var(--muted-2)">(opcional)</span></label><input id="cqrc-nota" value="${escHtml('Contraseña recibida en ruta ('+(ei.piloto||'repartidor')+(ei.recibe?', recibió '+ei.recibe:'')+')')}"></div></div>
     <div class="note n-danger" id="cqrc-err" style="display:none;margin:0"><span></span></div>`,
    ()=>{
      const fecha=$('#cqrc-fecha').value;
      if(!fecha){const e=$('#cqrc-err');e.style.display='flex';e.querySelector('span').textContent='Poné la fecha en que se cobra';return;}
      const nuevo={id:(recordatorios.reduce((m,x)=>Math.max(m,x.id||0),0)+1),
        titulo:ei.contrasena?('Contraseña de pago No. '+ei.contrasena):'Al crédito (sin contraseña)',
        nota:$('#cqrc-nota').value.trim(),tipo:'contrasena',refId:d.id,refLabel:ref+' · '+cli,
        fechaVencimiento:fecha,asignadoA:$('#cqrc-asig').value,prioridad:'normal',
        hecho:false,creadoPor:currentUser,creado:new Date().toISOString(),_nuevo:true};
      recordatorios.push(nuevo);
      if(typeof guardarRecordatorio==='function')guardarRecordatorio(nuevo);
      logAudit('Recordatorio creado',nuevo.titulo+' · '+ref+' · desde el cuadre');
      closeMod();
      if(typeof actualizarBellRec==='function')try{actualizarBellRec();}catch(e){}
      if(typeof renderCuadre==='function')renderCuadre();
      toast('🔔 Recordatorio agendado',fdate(fecha+'T12:00:00')+' · '+nuevo.asignadoA);
    });
  const b=$('#m-save');if(b)b.textContent='Agendar recordatorio';
}
window._cuadreRecContra=_cuadreRecContra;
function _cuadreRecordatorio(pid,key){
  if(typeof openRecordatorio!=='function')return;
  const dia=_cuadreFecha||fechaHoyGT();
  const nom=(()=>{const p=(pilotos||[]).find(x=>String(x.id)===String(pid));return (p&&p.nombre)||(typeof _nombreRepartidor==='function'?_nombreRepartidor(pid):'')||'repartidor';})();
  const man=(()=>{const d=new Date(fechaHoyGT()+'T12:00:00');d.setDate(d.getDate()+1);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');})();
  let titulo, nota;
  if(key){
    const it=_cuadreBuscaItem(pid,key);
    titulo='Cuadre '+nom+': falta '+(it?it.titulo:'algo');
    nota=[it&&it.sub,it&&it.monto?money(it.monto):'','Cuadre del '+fdate(dia+'T12:00:00')].filter(Boolean).join(' · ');
  }else{
    const n=(document.getElementById('cq-nota')||{}).value||'';
    titulo='Cuadre '+nom+(n.trim()?': '+n.trim():'');
    nota='Cuadre del '+fdate(dia+'T12:00:00');
  }
  openRecordatorio(null,{tipo:'tarea',titulo:titulo.slice(0,140),nota,fecha:man,asignadoA:currentUser});
}
window._cuadreRecordatorio=_cuadreRecordatorio;
async function cerrarCuadre(pid){
  const dia=_cuadreFecha; const its=_cuadreItemsDia(pid,dia);
  const nombre=((pilotos||[]).find(p=>String(p.id)===String(pid))||{}).nombre||_nombreRepartidor(pid)||'';
  const esperado=its.filter(x=>x.grupo==='efectivo'&&x.fisico).reduce((s,x)=>s+x.monto,0);
  const contado=Number(document.getElementById('cq-contado')?.value)||0;
  const dif=Math.round((contado-esperado)*100)/100;
  const nota=(document.getElementById('cq-nota')?.value||'').trim();
  const pend=its.filter(x=>!x.recibido);
  const hacer=async()=>{
    const _prevRow=_cuadresDia[String(pid)];
    const _hist=(_prevRow&&_prevRow.resumen&&Array.isArray(_prevRow.resumen.reaperturas))?_prevRow.resumen.reaperturas:[];
    const row={piloto_id:Number(pid),piloto_nombre:nombre,fecha:dia,resumen:Object.assign({items:its.map(x=>({grupo:x.grupo,titulo:x.titulo,monto:x.monto||0,recibido:!!x.recibido}))},_hist.length?{reaperturas:_hist}:{}),
      efectivo_esperado:esperado,efectivo_contado:contado,diferencia:dif,nota:nota||null,cerrado_por:currentUser,cerrado_el:new Date().toISOString()};
    let ok=false;
    try{const {error}=await sb.from('cuadres_ruta').upsert(row,{onConflict:'piloto_id,fecha'});ok=!error;if(error)console.warn('Cuadre no guardado:',error);}catch(e){console.warn(e);}
    logAudit('Cuadre cerrado',nombre+' · '+fdate(dia+'T12:00:00')+' · efectivo contado '+money(contado)+(dif?' · '+(dif>0?'sobraron ':'faltaron ')+money(Math.abs(dif)):' · cuadró')+(pend.length?' · '+pend.length+' sin marcar':'')+(nota?' · '+nota:''));
    closeMod&&document.getElementById('m-save')&&closeMod();
    _cuadresCargados=null;
    toast(ok?'✓ Cuadre cerrado':'⚠ Cuadre registrado solo en la bitácora',ok?nombre+(dif?' · '+(dif>0?'sobraron ':'faltaron ')+money(Math.abs(dif)):' · cuadró'):'Falta activar la tabla de cuadres en la base',!ok);
    renderCuadre();
  };
  if(pend.length||dif){
    confirmar('Cerrar cuadre',`${pend.length?`Hay <b>${pend.length}</b> cosa${pend.length!==1?'s':''} sin marcar como recibida${pend.length!==1?'s':''}.<br>`:''}${dif?`El efectivo ${dif>0?'sobra':'falta'} <b>${money(Math.abs(dif))}</b>.<br>`:''}¿Cerrar el cuadre igual? Queda registrado así.`,'Cerrar igual',hacer);
  }else hacer();
}
window.cerrarCuadre=cerrarCuadre;
// ── Reabrir un cuadre cerrado ──
// La fila del cierre NO se borra: se marca resumen.reabierto (quién, cuándo,
// motivo y cómo estaba el cierre anterior) y se suma a resumen.reaperturas,
// así queda el historial. Mientras está reabierto se puede volver a marcar /
// desmarcar y cerrar de nuevo (el nuevo cierre conserva las reaperturas).
function _cuadreReabierto(row){return !!(row&&row.resumen&&row.resumen.reabierto);}
window._cuadreReabierto=_cuadreReabierto;
function reabrirCuadre(pid){
  if(!canCuadre()){toast('Sin permiso','Solo logística o contabilidad manejan el cuadre',true);return;}
  const row=_cuadresDia[String(pid)]; if(!row||_cuadreReabierto(row))return;
  const nombre=row.piloto_nombre||_nombreRepartidor(pid)||'';
  openMod('Reabrir cuadre · '+nombre,`
    <p style="font-size:13px;margin-bottom:10px">El cuadre del <b>${fdate(row.fecha+'T12:00:00')}</b> lo cerró <b>${escHtml(row.cerrado_por||'')}</b>${Number(row.diferencia)?` · <b style="color:var(--danger)">${Number(row.diferencia)>0?'sobraron':'faltaron'} ${money(Math.abs(row.diferencia))}</b>`:' · cuadró'}.</p>
    <p style="font-size:12.5px;color:var(--muted);margin-bottom:10px">Al reabrirlo se puede corregir lo marcado y el efectivo contado, y después se cierra de nuevo. El cierre anterior queda en el historial.</p>
    <label>¿Por qué se reabre? <span style="color:var(--danger)">*</span></label>
    <input id="cq-reab-motivo" placeholder="Ej. el piloto trajo los Q620 que faltaban">
    <div class="note n-danger" id="cq-reab-err" style="display:none;margin:10px 0 0"><span>Escribí el motivo</span></div>`,
    async()=>{
      const motivo=(document.getElementById('cq-reab-motivo')?.value||'').trim();
      if(!motivo){document.getElementById('cq-reab-err').style.display='flex';return;}
      const ahora=new Date().toISOString();
      const antes={cerrado_por:row.cerrado_por,cerrado_el:row.cerrado_el,efectivo_contado:row.efectivo_contado,diferencia:row.diferencia,nota:row.nota};
      const ra={por:currentUser,fecha:ahora,motivo,antes};
      const res=Object.assign({},row.resumen||{});
      res.reabierto=ra; res.reaperturas=(Array.isArray(res.reaperturas)?res.reaperturas:[]).concat([ra]);
      let ok=false;
      try{const {data,error}=await sb.from('cuadres_ruta').update({resumen:res}).eq('id',row.id).select('id');ok=!error&&Array.isArray(data)&&data.length>0;if(error)console.warn('Cuadre no reabierto:',error);}catch(e){console.warn(e);}
      if(!ok){toast('No se pudo reabrir','Revisá la conexión e intentá de nuevo',true);return;}
      row.resumen=res;
      logAudit('Cuadre reabierto',nombre+' · '+fdate(row.fecha+'T12:00:00')+' · '+motivo+' · antes cerrado por '+(row.cerrado_por||'')+(Number(row.diferencia)?' · '+(Number(row.diferencia)>0?'sobraron ':'faltaron ')+money(Math.abs(row.diferencia)):' · cuadró'));
      closeMod(); if(_ppCuadre)_ppCuadre.t=0;
      toast('↺ Cuadre reabierto',nombre+' · ya se puede corregir y cerrar de nuevo');
      renderCuadre();
    });
  const sv=document.getElementById('m-save'); if(sv)sv.textContent='↺ Reabrir';
}
window.reabrirCuadre=reabrirCuadre;


// =====================================================================
//  PANEL (VEHÍCULO) DE CADA PILOTO POR DÍA  (tabla vehiculos_ruta)
//  Logística lo elige en Despachos (encabezado de cada piloto). Lo ve el
//  piloto en su inicio y en Mis entregas, sale en el Cuadre y Gasolina lo
//  propone al registrar una carga.
// =====================================================================
const _vehKey=v=>String(v||'').toUpperCase().replace(/[\s\-_.]/g,'');
function vehiculoDe(pid,fecha){
  if(pid==null)return '';
  const f=fecha||fechaHoyGT();
  const r=(typeof vehiculosRuta!=='undefined'?vehiculosRuta:[]).find(x=>String(x.pilotoId)===String(pid)&&x.fecha===f);
  return r?r.vehiculo:'';
}
window.vehiculoDe=vehiculoDe;
// Placas conocidas: las usadas en paneles y en Gasolina (sin repetir aunque
// estén escritas con o sin guion/espacio), las más usadas primero.
function vehiculosConocidos(){
  const cnt={},nom={};
  const add=v=>{const k=_vehKey(v);if(!k)return;cnt[k]=(cnt[k]||0)+1;if(!nom[k])nom[k]=String(v).trim().toUpperCase();};
  (typeof vehiculosRuta!=='undefined'?vehiculosRuta:[]).forEach(x=>add(x.vehiculo));
  (typeof gasolina!=='undefined'?gasolina:[]).forEach(x=>add(x.vehiculo));
  return Object.keys(cnt).sort((a,b)=>cnt[b]-cnt[a]).map(k=>nom[k]);
}
window.vehiculosConocidos=vehiculosConocidos;
// Selector del encabezado de cada piloto en Despachos.
function _despVehHTML(pid,fecha){
  const actual=vehiculoDe(pid,fecha);
  if(!canAsignarPiloto())return actual?`<span class="desp-veh">🚐 ${escHtml(actual)}</span>`:'';
  const lista=vehiculosConocidos();
  if(actual&&!lista.some(v=>_vehKey(v)===_vehKey(actual)))lista.unshift(actual);
  const opts=lista.map(v=>`<option value="${escHtml(v)}"${_vehKey(v)===_vehKey(actual)?' selected':''}>${escHtml(v)}</option>`).join('');
  return `<label class="desp-veh${actual?'':' sin'}" title="Qué panel lleva este piloto ${fecha===fechaHoyGT()?'hoy':'el '+fdate(fecha+'T12:00:00')}">🚐 <select onchange="_despSetVeh(${pid},'${fecha}',this)"><option value="">${actual?'— Quitar panel —':'Panel…'}</option>${opts}<option value="__otro">Otro…</option></select></label>`;
}
// Día al que aplica el panel en Despachos: el día elegido o, si no, hoy.
function _despVehFecha(){
  const v=($('#desp-fecha')||{}).value;
  if(v==='dia')return ($('#desp-fecha-dia')||{}).value||fechaHoyGT();
  if(v==='manana'){const d=new Date(fechaHoyGT()+'T12:00:00');d.setDate(d.getDate()+1);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
  return fechaHoyGT();
}
async function _despSetVeh(pid,fecha,sel){
  let v=sel.value;
  if(v==='__otro'){
    v=((window.prompt&&window.prompt('Placa o nombre del panel:'))||'').trim().toUpperCase();
    if(!v){renderDespachos();return;}
    const igual=vehiculosConocidos().find(x=>_vehKey(x)===_vehKey(v)); if(igual)v=igual;
  }
  const nom=(()=>{const p=(pilotos||[]).find(x=>String(x.id)===String(pid));return (p&&p.nombre)||_nombreRepartidor(pid)||'piloto';})();
  // Otro piloto ya tiene ese panel ese día: avisar (puede ser a propósito, ej. dos en el mismo carro).
  if(v){const otro=(vehiculosRuta||[]).find(x=>x.fecha===fecha&&String(x.pilotoId)!==String(pid)&&_vehKey(x.vehiculo)===_vehKey(v));
    if(otro){const n2=((pilotos||[]).find(x=>String(x.id)===String(otro.pilotoId))||{}).nombre||'otro piloto';
      if(!confirm('El panel '+v+' ya está asignado a '+n2+' ese día. ¿Asignarlo también a '+nom+'?')){renderDespachos();return;}}}
  sel.disabled=true;
  const r=await guardarVehiculoRuta(fecha,pid,v,currentUser);
  if(r===null||r===false){toast('No se pudo guardar el panel','Revisá tu conexión e intentá de nuevo',true);renderDespachos();return;}
  vehiculosRuta=(vehiculosRuta||[]).filter(x=>!(String(x.pilotoId)===String(pid)&&x.fecha===fecha));
  if(v&&r&&r.id)vehiculosRuta.push(r);
  logAudit(v?'Panel asignado':'Panel quitado',nom+' · '+fdate(fecha+'T12:00:00')+(v?' · '+v:''));
  toast(v?'🚐 Panel asignado':'Panel quitado',nom+(v?' lleva '+v:''));
  renderDespachos();
}
window._despSetVeh=_despSetVeh;
