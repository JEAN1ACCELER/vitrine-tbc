require('dotenv').config();

const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function remove() {
  const result = await pool.query(
    'UPDATE tours SET active = false WHERE id = $1 OR slug = $2 OR name = $3 RETURNING id, name, active',
    [4, 'voadeira-do-sol', 'Voadeira do Sol']
  );

  console.log(JSON.stringify(result.rows));
}

remove()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
