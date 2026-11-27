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

INSERT INTO tours (slug, name, category, location, description, duration, image_url, price_cents, transport_price_cents, meal_price_cents, capacity_per_day)
VALUES
      ('trilha-das-aguas', 'Trilha das Águas', 'Trilha ecológica', 'Comunidade São Jorge · AM', 'Caminhada por mata de terra firme, igarapés e uma queda d’água cuidada pela comunidade.', '5 horas', 'https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=1200&q=85', 14500, 8000, 4500, 12)
    , ('rio-ao-amanhecer', 'Rio ao amanhecer', 'Pesca esportiva', 'Lago do Puraquequara · AM', 'Saída cedo com guia local, pesca esportiva de baixo impacto e café da manhã regional.', '6 horas', 'https://images.unsplash.com/photo-1500375592092-40eb2168fd21?auto=format&fit=crop&w=1200&q=85', 22000, 12000, 5500, 8)
    , ('saberes-da-floresta', 'Saberes da floresta', 'Vivência comunitária', 'Aldeia Nova Esperança · AM', 'Um dia de troca com famílias da comunidade, oficina de artesanato e almoço feito no território.', 'Dia inteiro', 'https://images.unsplash.com/photo-1511497584788-876760111969?auto=format&fit=crop&w=1200&q=85', 18000, 9500, 6000, 10)
    , ('voadeira-do-sol', 'Voadeira do Sol', 'Passeio de voadeira', 'Porto da Ceasa · AM', 'Navegação por furos e praias de rio com parada para banho em área autorizada.', '4 horas', 'https://images.unsplash.com/photo-1470770841072-f978cf4d019e?auto=format&fit=crop&w=1200&q=85', 16000, 0, 3500, 10)
ON CONFLICT (slug) DO NOTHING;