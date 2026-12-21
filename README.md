# NOSSO ÁLBUM ❤️

Álbum digital privado e sofisticado para casais guardarem fotografias, lembranças e momentos especiais.

**Frase:** *Cada fotografia guarda um pedacinho da nossa história.*

---

## Tecnologias

- HTML5 + CSS3 + JavaScript puro (Vanilla JS)
- Supabase (Auth, Database, Storage)
- Vercel (hospedagem)

**Sem frameworks** (React, Vue, Next.js, Tailwind, etc.)

---

## Estrutura do Projeto

```
/
├── index.html          # Página inicial (Nosso cantinho)
├── login.html          # Login privado
├── albums.html         # Galeria de álbuns
├── album.html          # Visualização de um álbum + upload
├── timeline.html       # Nossa História (linha do tempo)
├── profile.html        # Perfil + Favoritos
├── css/
│   └── style.css       # Estilos completos (tema claro/escuro)
├── js/
│   ├── supabase.js     # Configuração do cliente Supabase
│   ├── auth.js         # Login e autenticação
│   ├── main.js         # Utilitários, tema, contador, favoritos
│   ├── albums.js       # CRUD de álbuns e fotos
│   ├── upload.js       # Upload para Storage
│   └── timeline.js     # Linha do tempo
├── supabase-setup.sql  # Script SQL completo
└── README.md
```

---

## Configuração do Supabase

### 1. Criar projeto

1. Acesse [supabase.com](https://supabase.com) e crie um novo projeto.
2. Anote a **URL** e a **anon/public key** (Settings → API).

### 2. Configurar o código

Abra `js/supabase.js` e substitua:

```js
const SUPABASE_URL = 'https://SEU_PROJETO.supabase.co';
const SUPABASE_ANON_KEY = 'SUA_ANON_KEY_AQUI';
```

### 3. Executar o SQL

1. No painel Supabase, vá em **SQL Editor**.
2. Cole e execute todo o conteúdo de `supabase-setup.sql`.
3. Isso cria as tabelas, políticas RLS, bucket de storage e álbuns iniciais.

### 4. Criar os usuários autorizados

Em **Authentication → Users → Add user**:

| Email                        | Senha  | Auto Confirm |
|-----------------------------|--------|--------------|
| ymaximmus10@gmail.com       | momos  | Sim          |
| amandinhadallan@gmail.com   | momos  | Sim          |

### 5. Desativar cadastro público

**Authentication → Providers → Email** → desmarque **Enable sign ups**.

### 6. Storage

O script já cria o bucket `photos` (privado). Se não criar automaticamente:

- Storage → New bucket → nome: `photos` → **Private**.

---

## Publicar na Vercel

1. Faça push do projeto para um repositório GitHub.
2. Acesse [vercel.com](https://vercel.com) → **New Project** → importe o repositório.
3. Framework Preset: **Other**.
4. Deploy.

Não são necessárias variáveis de ambiente no Vercel (as chaves ficam no `supabase.js` — a anon key é pública por design).

---

## Funcionalidades

- Login privado apenas para os dois e-mails autorizados
- Sessão persistente
- Tema claro / escuro
- Contador de dias juntos
- Álbuns com capas, CRUD completo
- Upload múltiplo de fotos com preview e progresso
- Visualização em lightbox com navegação
- Favoritar fotos (coração)
- Página de favoritos
- Linha do tempo (Nossa História) com foto opcional
- Design responsivo (mobile com 2 colunas)
- Animações suaves e estética premium romântica

---

## Segurança

- RLS ativo em todas as tabelas
- Apenas usuários autenticados acessam dados
- Validação de e-mails autorizados no frontend e no Auth
- Bucket de Storage privado
- Cadastro público desativado
- Nenhuma senha ou service_role key no código

---

## Ajustes opcionais

- **Data do relacionamento**: em `js/main.js`, altere a linha:
  ```js
  const startDate = new Date('2024-01-01');
  ```
- **Foto principal da home**: substitua o `src` da imagem em `index.html` após fazer upload.

---

Feito com carinho para vocês dois. ❤️
