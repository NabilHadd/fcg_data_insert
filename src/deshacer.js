const fs = require('node:fs');
const { conectar } = require('./db');

// Borra solo las entrevistas de un archivo *_insertados.json. Si alguna cambió
// después de la carga, no borra ninguna: alguien ya trabajó sobre ella.
async function main() {
  const args = process.argv.slice(2);
  const ejecutar = args.includes('--ejecutar');
  const [archivo, ...sobrantes] = args.filter((a) => a !== '--ejecutar');
  if (!archivo || sobrantes.length > 0) {
    throw new Error('Uso: node src/deshacer.js <archivo_insertados.json> [--ejecutar]');
  }
  const carga = JSON.parse(fs.readFileSync(archivo, 'utf8'));
  const { db, destino } = await conectar();
  try {
    if (destino.base !== carga.base || destino.host !== carga.host) {
      throw new Error(
        `La carga se hizo en ${carga.base} (${carga.host}), pero estás conectado a ` +
          `${destino.base} (${destino.host})`,
      );
    }
    console.log(`Modo: ${ejecutar ? 'BORRADO REAL' : 'simulación (no borra)'}`);
    console.log(`Base: ${destino.base} en ${destino.host}`);

    await db.query(ejecutar ? 'BEGIN' : 'BEGIN READ ONLY');
    try {
      const borrar = [];
      const cambiadas = [];
      for (const e of carga.entrevistas) {
        const { rows } = await db.query(
          `SELECT e.rut_estudiante = $2
                  AND e.updated_at = $3::timestamp
                  AND c.updated_at = $3::timestamp AS intacta
             FROM entrevista e LEFT JOIN comentario c ON c.entrevista_id = e.id
            WHERE e.id = $1 ${ejecutar ? 'FOR UPDATE OF e' : ''}`,
          [e.id, e.rut_estudiante, e.updated_at],
        );
        if (rows.length === 0) continue; // ya no existe
        (rows[0].intacta ? borrar : cambiadas).push(e);
      }
      if (cambiadas.length > 0) {
        throw new Error(
          'Estas entrevistas cambiaron después de la carga; no se borró ninguna: ' +
            cambiadas.map((e) => `${e.id_local} (id ${e.id})`).join(', '),
        );
      }
      const ids = borrar.map((e) => e.id);
      if (ejecutar) {
        await db.query('DELETE FROM comentario WHERE entrevista_id = ANY($1)', [ids]);
        await db.query('DELETE FROM entrevista WHERE id = ANY($1)', [ids]);
      }
      await db.query('COMMIT');
      console.log(`${ejecutar ? 'Borradas' : 'Por borrar'}: ${ids.length} de ${carga.entrevistas.length}`);
    } catch (e) {
      await db.query('ROLLBACK');
      throw e;
    }
  } finally {
    await db.end();
  }
}

main().catch((e) => {
  console.error(`Error: ${e.message || e.code}`);
  process.exitCode = 1;
});
