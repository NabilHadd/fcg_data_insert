const fs = require('node:fs');
const path = require('node:path');
const { Client } = require('pg');
const { RAIZ } = require('./opciones');

function leerUrl() {
  let url = process.env.DATABASE_URL;
  const archivo = path.join(RAIZ, '.env');
  if (!url && fs.existsSync(archivo)) {
    const linea = fs
      .readFileSync(archivo, 'utf8')
      .split(/\r?\n/)
      .find((l) => l.startsWith('DATABASE_URL='));
    url = linea?.slice('DATABASE_URL='.length).trim().replace(/^(["'])(.*)\1$/, '$2');
  }
  if (!url) throw new Error('Falta DATABASE_URL (en el entorno o en .env).');
  return url;
}

async function conectar() {
  let url;
  try {
    url = new URL(leerUrl());
  } catch (e) {
    if (e.code !== 'ERR_INVALID_URL') throw e;
    // No se muestra la URL: contiene la contraseña.
    throw new Error(
      'DATABASE_URL no es válida. Revisa que la contraseña esté codificada (# es %23).',
    );
  }
  url.searchParams.delete('schema'); // parámetro de Prisma, pg no lo usa

  const db = new Client({ connectionString: url.toString() });
  await db.connect();
  // Prisma guarda las fechas en UTC en columnas sin zona horaria.
  await db.query("SET TIME ZONE 'UTC'");
  const { rows } = await db.query('SELECT current_database() AS base');
  return { db, destino: { host: url.hostname, base: rows[0].base } };
}

module.exports = { conectar };
