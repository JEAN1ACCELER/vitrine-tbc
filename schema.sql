CREATE TABLE IF NOT EXISTS tours(
      id SERIAL PRIMARY KEY
    , slug TEXT NOT NULL UNIQUE
    , name TEXT NOT NULL
    , category TEXT NOT NULL
    , location TEXT NOT NULL
    , description TEXT NOT NULL
    , duration TEXT NOT NULL
    , image_url TEXT NOT NULL
    , price_cents INTEGER NOT NULL CHECK (price_cents >= 0)
    , transport_price_cents INTEGER NOT NULL DEFAULT 0 CHECK (transport_price_cents >= 0)
    , meal_price_cents INTEGER NOT NULL DEFAULT 0 CHECK (meal_price_cents >= 0)
    , capacity_per_day INTEGER NOT NULL CHECK (capacity_per_day > 0)
    , active BOOLEAN NOT NULL DEFAULT TRUE
    , created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS reservations(
      id BIGSERIAL PRIMARY KEY
    , tour_id INTEGER NOT NULL REFERENCES tours (id)
    , guest_name TEXT NOT NULL
    , email TEXT NOT NULL
    , phone TEXT NOT NULL
    , visit_date DATE NOT NULL
    , guest_count INTEGER NOT NULL CHECK (guest_count > 0)
    , unit_price_cents INTEGER NOT NULL
    , total_cents INTEGER NOT NULL
    , deposit_cents INTEGER NOT NULL
    , includes_transport BOOLEAN NOT NULL DEFAULT FALSE
    , includes_meal BOOLEAN NOT NULL DEFAULT FALSE
    , payment_status TEXT NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending', 'paid'))
    , status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'cancelled'))
    , created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS reservations_tour_date_status_idx
    ON reservations(tour_id, visit_date, status);
CREATE INDEX IF NOT EXISTS reservations_date_idx ON reservations(visit_date);

CREATE TABLE IF NOT EXISTS users(
      id BIGSERIAL PRIMARY KEY
    , name TEXT NOT NULL
    , email TEXT NOT NULL UNIQUE
    , password_hash TEXT NOT NULL
    , phone TEXT
    , created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO tours (slug, name, category, location, description, duration, image_url, price_cents, transport_price_cents, meal_price_cents, capacity_per_day)
VALUES
      ('praca-luiza-valerio', 'Praça Luiza Valério', 'Vivência cultural', 'Praça do Relógio · Itacoatiara, AM', 'Conheça a Praça do Relógio, criada em 1968 pelo prefeito Aurélio Vieira dos Santos. A torre histórica ajudou como referência de horário para navegantes e permanece como marco urbano às margens do Amazonas.', '2 horas', '/images/praca-do-relogio-itacoatiara.png', 4500, 3500, 2500, 20)
    , ('orla-de-itacoatiara', 'Orla de Itacoatiara', 'Passeio natural', 'Orla fluvial · Itacoatiara, AM', 'A Orla de Itacoatiara é um refúgio natural com praias de água doce, paisagens exuberantes e tranquilidade. Caminhadas à beira-rio, observação da natureza e passeios de barco proporcionam momentos inspiradores para famílias e viajantes.', '3 horas', '/images/orla-de-itacoatiara.png', 6000, 4500, 3000, 30)
    , ('centro-de-eventos-juracema-holanda', 'Centro de Eventos Juracema Holanda', 'Evento cultural', 'Bairro São Francisco · Itacoatiara, AM', 'Conheça o principal espaço cultural de Itacoatiara, palco de shows, conferências, feiras e festivais como Fecani e ExpoFest. Uma oportunidade para viver a arte, a convivência comunitária e o calendário cultural da cidade.', '4 horas', '/images/centro-de-eventos-juracema-holanda.png', 5000, 4000, 3000, 40)
    , ('voadeira-do-sol', 'Voadeira do Sol', 'Passeio de voadeira', 'Porto da Ceasa · AM', 'Navegação por furos e praias de rio com parada para banho em área autorizada.', '4 horas', 'https://images.unsplash.com/photo-1470770841072-f978cf4d019e?auto=format&fit=crop&w=1200&q=85', 16000, 0, 3500, 10)
ON CONFLICT (slug) DO NOTHING;