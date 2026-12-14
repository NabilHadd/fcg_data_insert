const path = require('node:path');
const { RAIZ, AYUDA, leerOpciones } = require('./opciones');
const { conectar } = require('./db');
const { leerGeneracion } = require('./lectura');
const { cargarBecario } = require('./carga');
const { escribirCsv, escribirJson, prefijoSalida } = require('./reporte');

async function main() {
  const op = leerOpciones(process.argv.slice(2));
  if (op.ayuda) return console.log(AYUDA);

  const becarios = leerGeneracion(path.join(RAIZ, 'data', 'input', op.generacion), op.generacion);
  const { db, destino } = await conectar();
  const total = { insertadas: 0, yaCargadas: 0, omitidas: 0, avisos: 0, fallidos: 0 };

  try {
    console.log(`Modo:       ${op.ejecutar ? 'CARGA REAL' : 'simulación (no escribe en la base)'}`);
    console.log(`Base:       ${destino.base} en ${destino.host}`);
    console.log(`Generación: ${op.generacion} (${becarios.length} becarios)`);
    console.log(`Dudosas:    ${op.incluirDudosas ? 'se incluyen' : 'no se cargan'}\n`);

    const salida = prefijoSalida(
      path.join(RAIZ, 'data', 'output', op.generacion),
      op.ejecutar ? 'carga' : 'simulacion',
    );
    const filas = [];
    const insertados = { ...destino, generacion: op.generacion, entrevistas: [] };
    const guardar = () => {
      escribirCsv(`${salida}_reporte.csv`, filas);
      if (op.ejecutar) escribirJson(`${salida}_insertados.json`, insertados);
    };
    guardar(); // si no se puede escribir el reporte, falla antes de cargar nada

    for (const { archivo, json, errores } of becarios) {
      const b = json?.becario;
      const nombre = b ? `${b.nombre} ${b.apellido}` : archivo;
      const fila = (tipo, motivo, e) =>
        filas.push({
          tipo,
          archivo,
          rut: b?.rut,
          becario: nombre,
          id_local: e?.id_local,
          fecha_hora: e?.fecha_hora,
          motivo,
        });

      try {
        if (errores.length > 0) throw new Error(errores.join(' / '));
        const r = await cargarBecario(db, json, op);
        r.omitidas.forEach((o) => fila('ENTREVISTA NO CARGADA', o.motivo, o.entrevista));
        r.avisos.forEach((a) => fila('AVISO', a.motivo, a.entrevista));
        insertados.entrevistas.push(...(op.ejecutar ? r.insertadas : []));
        total.insertadas += r.insertadas.length;
        total.yaCargadas += r.yaCargadas;
        total.omitidas += r.omitidas.length;
        total.avisos += r.avisos.length;
        console.log(
          `  ok     ${nombre}: ${r.insertadas.length} ${op.ejecutar ? 'cargadas' : 'por cargar'}, ` +
            `${r.yaCargadas} ya estaban, ${r.omitidas.length} omitidas`,
        );
      } catch (e) {
        total.fallidos++;
        fila('BECARIO NO CARGADO', e.message);
        console.log(`  FALLÓ  ${nombre}: ${e.message}`);
      }
      guardar(); // tras cada becario, para no perder el registro si se interrumpe
    }

    console.log(
      `\n${op.ejecutar ? 'Cargadas' : 'Por cargar'}: ${total.insertadas} | ` +
        `ya estaban: ${total.yaCargadas} | omitidas: ${total.omitidas} | ` +
        `avisos: ${total.avisos} | becarios no cargados: ${total.fallidos}`,
    );
    console.log(`Reporte: ${salida}_reporte.csv`);
    if (op.ejecutar) console.log(`Para deshacer: ${salida}_insertados.json`);
    if (total.fallidos > 0) process.exitCode = 1;
  } finally {
    await db.end();
  }
}

main().catch((e) => {
  console.error(`Error: ${e.message || e.code}`);
  process.exitCode = 1;
});
