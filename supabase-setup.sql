-- ============================================
-- NOSSO ÁLBUM ❤️ - Script de configuração Supabase
-- Execute no SQL Editor do painel Supabase
-- ============================================

-- 1. TABELAS

-- Profiles (opcional, para dados extras)
CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT,
  display_name TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Álbuns
CREATE TABLE IF NOT EXISTS albums (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  cover_path TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Fotografias
CREATE TABLE IF NOT EXISTS photos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  album_id UUID REFERENCES albums(id) ON DELETE CASCADE,
  storage_path TEXT NOT NULL,
  caption TEXT,
  file_name TEXT,
  file_size BIGINT,
  uploaded_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Linha do tempo
CREATE TABLE IF NOT EXISTS timeline (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT,
  event_date DATE NOT NULL,
  photo_path TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Favoritos
CREATE TABLE IF NOT EXISTS favorites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  photo_id UUID REFERENCES photos(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(photo_id, user_id)
);

-- 2. ÍNDICES
CREATE INDEX IF NOT EXISTS idx_photos_album ON photos(album_id);
CREATE INDEX IF NOT EXISTS idx_photos_created ON photos(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_favorites_user ON favorites(user_id);
CREATE INDEX IF NOT EXISTS idx_timeline_date ON timeline(event_date);

-- 3. HABILITAR RLS
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE albums ENABLE ROW LEVEL SECURITY;
ALTER TABLE photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE timeline ENABLE ROW LEVEL SECURITY;
ALTER TABLE favorites ENABLE ROW LEVEL SECURITY;

-- 4. POLÍTICAS RLS
-- Apenas usuários autenticados (os dois emails autorizados) podem acessar tudo

-- Profiles
CREATE POLICY "Usuários autenticados veem profiles"
  ON profiles FOR SELECT TO authenticated USING (true);

CREATE POLICY "Usuários atualizam próprio profile"
  ON profiles FOR UPDATE TO authenticated USING (auth.uid() = id);

-- Albums - ambos podem ler, criar, editar e excluir
CREATE POLICY "Álbuns visíveis para autenticados"
  ON albums FOR SELECT TO authenticated USING (true);

CREATE POLICY "Autenticados criam álbuns"
  ON albums FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "Autenticados editam álbuns"
  ON albums FOR UPDATE TO authenticated USING (true);

CREATE POLICY "Autenticados excluem álbuns"
  ON albums FOR DELETE TO authenticated USING (true);

-- Photos
CREATE POLICY "Fotos visíveis para autenticados"
  ON photos FOR SELECT TO authenticated USING (true);

CREATE POLICY "Autenticados enviam fotos"
  ON photos FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "Autenticados excluem fotos"
  ON photos FOR DELETE TO authenticated USING (true);

CREATE POLICY "Autenticados atualizam fotos"
  ON photos FOR UPDATE TO authenticated USING (true);

-- Timeline
CREATE POLICY "Timeline visível para autenticados"
  ON timeline FOR SELECT TO authenticated USING (true);

CREATE POLICY "Autenticados criam eventos"
  ON timeline FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "Autenticados editam eventos"
  ON timeline FOR UPDATE TO authenticated USING (true);

CREATE POLICY "Autenticados excluem eventos"
  ON timeline FOR DELETE TO authenticated USING (true);

-- Favorites
CREATE POLICY "Favoritos visíveis para autenticados"
  ON favorites FOR SELECT TO authenticated USING (true);

CREATE POLICY "Usuário gerencia seus favoritos"
  ON favorites FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Usuário remove seus favoritos"
  ON favorites FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- 5. STORAGE BUCKET
-- Execute no painel: Storage > New bucket > nome: "photos" > Private

-- Políticas de Storage (execute após criar o bucket)
INSERT INTO storage.buckets (id, name, public)
VALUES ('photos', 'photos', false)
ON CONFLICT (id) DO NOTHING;

-- Permitir upload/download apenas para autenticados
CREATE POLICY "Autenticados fazem upload"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'photos');

CREATE POLICY "Autenticados leem fotos"
  ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'photos');

CREATE POLICY "Autenticados excluem fotos"
  ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'photos');

-- 6. ÁLBUNS INICIAIS
INSERT INTO albums (name, description) VALUES
  ('Nossos momentos', 'Os momentos cotidianos que fazem a diferença'),
  ('Viagens', 'Nossas aventuras pelo mundo'),
  ('Datas especiais', 'Aniversários, comemorações e datas marcantes'),
  ('Nossos encontros', 'Cada vez que estivemos juntos'),
  ('Fotos favoritas', 'As imagens que mais amamos'),
  ('Memórias aleatórias', 'Momentos espontâneos e inesquecíveis')
ON CONFLICT DO NOTHING;

-- 7. TRIGGER para criar profile automaticamente
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, display_name)
  VALUES (
    NEW.id,
    NEW.email,
    CASE 
      WHEN NEW.email = 'ymaximmus10@gmail.com' THEN 'Ymax'
      WHEN NEW.email = 'amandinhadallan@gmail.com' THEN 'Amanda'
      ELSE split_part(NEW.email, '@', 1)
    END
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================
-- IMPORTANTE: Criar os usuários manualmente
-- ============================================
-- No painel Supabase > Authentication > Users > Add user
-- 
-- Usuário 1:
--   Email: ymaximmus10@gmail.com
--   Password: momos
--   Auto Confirm User: SIM
--
-- Usuário 2:
--   Email: amandinhadallan@gmail.com
--   Password: momos
--   Auto Confirm User: SIM
--
-- Desative o cadastro público:
-- Authentication > Providers > Email > Disable "Enable sign ups"
-- ============================================
