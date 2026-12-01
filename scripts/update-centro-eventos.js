require('dotenv').config();

const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function update() {
  await pool.query(
    `UPDATE tours SET
       slug = $1,
       name = $2,
       category = $3,
       location = $4,
       description = $5,
       duration = $6,
       image_url = $7,
       price_cents = $8,
       transport_price_cents = $9,
       meal_price_cents = $10,
       capacity_per_day = $11
     WHERE slug = $12 OR name = $13`,
    [
      'centro-de-eventos-juracema-holanda',
      'Centro de Eventos Juracema Holanda',
      'Evento cultural',
      'Bairro São Francisco · Itacoatiara, AM',
      'Conheça o principal espaço cultural de Itacoatiara, palco de shows, conferências, feiras e festivais como Fecani e ExpoFest. Uma oportunidade para viver a arte, a convivência comunitária e o calendário cultural da cidade.',
      '4 horas',
      '/images/centro-de-eventos-juracema-holanda.png',
      5000,
      4000,
      3000,
      40,
      'centro-de-eventos-juracema-holanda',
      'Saberes da floresta'
    ]
  );

  console.log('Centro de Eventos atualizado.');
}

update()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
