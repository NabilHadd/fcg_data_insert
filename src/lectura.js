const fs = require('node:fs');
const path = require('node:path');
const { rutValido, aTimestampUtc } = require('./reglas');

const ISO_CON_ZONA = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;

// Lee los JSON de una generación. Los archivos que empiezan con "_" son
// reportes de la extracción, no becarios.
function leerGeneracion(carpeta, generacion) {
  if (!fs.existsSync(carpeta)) throw new Error(`No existe la carpeta ${carpeta}`);
  const archivos = fs
    .readdirSync(carpeta)
    .filter((a) => a.endsWith('.json') && !a.startsWith('_'))
    .sort();
  if (archivos.length === 0) throw new Error(`No hay archivos JSON en ${carpeta}`);

  return archivos.map((archivo) => {
    try {
      const json = JSON.parse(fs.readFileSync(path.join(carpeta, archivo), 'utf8'));
      return { archivo, json, errores: validar(json, archivo, generacion) };
    } catch (e) {
      return { archivo, json: null, errores: [`JSON ilegible: ${e.message}`] };
    }
  });
}

function validar(json, archivo, generacion) {
  const errores = [];
  const b = json?.becario;
  if (!b || !Array.isArray(json.entrevistas)) return ['Estructura inesperada'];

  if (!b.rut) errores.push(`Becario sin RUT: ${json.razon ?? 'sin detalle'}`);
  else if (!rutValido(b.rut)) errores.push(`RUT inválido: ${b.rut}`);
  else if (archivo !== `${b.rut}.json`) errores.push(`El RUT ${b.rut} no coincide con el archivo`);

  if (`G${b.gen}` !== generacion) errores.push(`El JSON es de G${b.gen}, no de ${generacion}`);

  const claves = new Set();
  for (const e of json.entrevistas) {
    const error = (texto) => errores.push(`${e.id_local ?? 'sin id_local'}: ${texto}`);
    if (!['completa', 'dudosa', 'incompleta'].includes(e.integridad)) {
      error(`integridad desconocida (${e.integridad})`);
      continue;
    }
    if (e.integridad === 'incompleta') continue; // nunca se carga

    if (!ISO_CON_ZONA.test(e.fecha_hora ?? '') || Number.isNaN(Date.parse(e.fecha_hora))) {
      error('fecha_hora inválida o sin zona horaria');
      continue;
    }
    if (!Number.isInteger(e.duracion_s) || e.duracion_s <= 0) error('duracion_s inválida');
    if (!rutValido(e.rut_entrevistador)) error('rut_entrevistador inválido');
    if (typeof e.comentario !== 'string' || !e.comentario.trim()) error('comentario vacío');
    if (e.resumen != null && typeof e.resumen !== 'string') error('resumen inválido');

    const clave = `${e.rut_entrevistador}|${aTimestampUtc(new Date(e.fecha_hora))}`;
    if (claves.has(clave)) error('fecha_hora repetida dentro del mismo becario');
    claves.add(clave);
  }
  return errores;
}

module.exports = { leerGeneracion, validar };
