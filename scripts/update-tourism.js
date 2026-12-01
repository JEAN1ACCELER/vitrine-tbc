require('dotenv').config();

const { Pool } = require('pg');
const pool = new Pool({ connectionString: process.env.DATABASE_URL });

async function update() {
  await pool.query(
    `UPDATE tours SET slug = $1, name = $2, category = $3, location = $4, description = $5,
       duration = $6, image_url = $7, price_cents = $8, transport_price_cents = $9,
       meal_price_cents = $10, capacity_per_day = $11
     WHERE id = $12`,
    [
      'praca-luiza-valerio',
      'Praça Luiza Valério',
      'Vivência cultural',
      'Praça do Relógio · Itacoatiara, AM',
      'Conheça a Praça do Relógio, criada em 1968 pelo prefeito Aurélio Vieira dos Santos. A torre histórica ajudou como referência de horário para navegantes e permanece como marco urbano às margens do Amazonas.',
      '2 horas', '/images/praca-do-relogio-itacoatiara.png', 4500, 3500, 2500, 20, 1
    ]
  );

  await pool.query(
    `UPDATE tours SET slug = $1, name = $2, category = $3, location = $4, description = $5,
       duration = $6, image_url = $7, price_cents = $8, transport_price_cents = $9,
       meal_price_cents = $10, capacity_per_day = $11
     WHERE slug = $12 OR name = $13`,
    [
      'orla-de-itacoatiara',
      'Orla de Itacoatiara',
      'Passeio natural',
      'Orla fluvial · Itacoatiara, AM',
      'A Orla de Itacoatiara é um refúgio natural com praias de água doce, paisagens exuberantes e tranquilidade. Caminhadas à beira-rio, observação da natureza e passeios de barco proporcionam momentos inspiradores para famílias e viajantes.',
      '3 horas', '/images/orla-de-itacoatiara.png', 6000, 4500, 3000, 30,
      'rio-ao-amanhecer', 'Rio ao amanhecer'
    ]
  );

  console.log('Roteiros locais atualizados.');
}

update().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
}).finally(() => pool.end());
