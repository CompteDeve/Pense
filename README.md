<p align="center">
  <img src="public/logo.svg" width="88" alt="Logo Pensa" />
</p>

<h1 align="center">Pensa</h1>
<p align="center"><strong>L'IA qui fait réfléchir, pas copier.</strong><br/>Projet pour Ryze Hacks 2026 — thème « AI in Education ».</p>

---

## L'idée

Aujourd'hui, un élève peut demander la réponse à une IA et la recopier. Il n'apprend rien, et le professeur ne voit pas ce que la classe n'a pas compris.

Pensa change ça :

- **L'élève** fait ses devoirs avec un tuteur IA qui **ne donne jamais la réponse**, seulement des indices, du plus léger au plus précis.
- **Le professeur** voit **les erreurs de toute la classe**, **qui a besoin d'aide**, et l'IA lui dit **quoi revoir au prochain cours**. Un **assistant IA** l'aide à préparer ses cours, puis à les publier en PDF ou en devoir.

Il y a deux espaces, comme Google Classroom : un pour le **professeur**, un pour l'**élève**. L'élève rejoint une matière avec un **code d'invitation**.

## Le parcours de A à Z

1. Le professeur crée son compte, puis ses **niveaux** et ses **classes** (ex. Collège → 3ème année collège B).
2. Il crée une **matière** dans une classe. Pensa lui donne un **code d'invitation** à partager.
3. Il organise la matière en **chapitres** et y dépose ses **cours** (PDF, Word, vidéos, liens…).
4. Avec l'**Assistant IA**, il prépare un cours ; il le publie **en PDF** dans un chapitre, ou en fait un **devoir** déjà rempli.
5. L'élève crée son compte, entre le code et voit la matière : les cours par chapitre et les devoirs avec leur statut.
6. L'élève fait le devoir : il demande des **indices** à l'IA, écrit ses réponses et **rend** le devoir. L'IA corrige.
7. Le professeur reçoit une **notification**, voit les **rendus**, et la page **Analyse de la classe** lui montre les erreurs fréquentes, les élèves à aider et le **conseil de l'IA**.

## Fonctionnalités

### Comptes
- Inscription en choisissant **Professeur** ou **Élève** (nom d'utilisateur, e-mail, mot de passe), puis connexion avec l'e-mail **ou** le nom d'utilisateur.
- **Mot de passe oublié** en 3 pages : l'e-mail, puis le **code à 6 chiffres** reçu par e-mail (valable 15 minutes, 5 essais), puis le nouveau mot de passe.
- Mots de passe chiffrés (bcrypt), session dans un cookie `httpOnly` signé. Chacun arrive dans **son espace** ; un élève ne peut pas ouvrir l'espace professeur.

### Espace professeur
- **Barre latérale** : Tableau de bord, Niveaux et classes, Mes matières, Analyse de la classe, et la section **Assistant IA** (un bouton « Nouveau chat » et les discussions récentes).
- **Niveaux et classes** : niveaux choisis dans une liste (Primaire, Collège, Lycée, Universitaire), puis les classes de chaque niveau, avec un groupe facultatif (ex. « B ») ou un nom libre.
- **Matières** : nom, classe, description, couleur. Chaque matière a deux codes qui ne changent jamais :
  - le **code d'invitation** (ex. `MAT-7K3QX9`) pour les élèves, avec un bouton **Inviter** (copier) et, sur téléphone, **Partager** (WhatsApp, SMS…) ;
  - le **code matière** court (ex. `MAT482`), utilisé dans les tableaux et les graphiques.
- **Chapitres** : numérotés tout seuls (« Chapitre 1 », « Chapitre 2 »…), avec le nom donné par le professeur en sous-titre. On peut les modifier ou les supprimer.
- **Cours** (dans un chapitre) : fichiers (PDF, Word, PowerPoint, Excel, images, vidéos, audio, ZIP — 100 Mo max, avec une barre de progression) ou liens.
- **Devoirs** : titre, consignes, date limite, nombre maximum d'indices par exercice, et les exercices avec leur réponse attendue.
  - Fichiers : le devoir complet (PDF ou photo) et un fichier par exercice (PDF, PNG, JPG, WEBP, GIF — 10 Mo max).
  - Option **« Refuser les rendus après la date limite »** : après la date, l'élève ne peut plus rendre (cadenas). Sinon, il peut rendre en retard.
  - Règle fixe : l'IA ne donne **jamais** la réponse.
- **Rendus** : pour chaque devoir, chaque élève avec son statut (À faire, Manquant, Rendu, Rendu en retard), la date, le score et le fichier rendu.
- **Élèves** d'une matière : réussite, indices utilisés, statut (À aider, En progrès, Autonome). Le professeur peut retirer un élève.
- **Tableau de bord** (seulement des chiffres et des graphiques) :
  - niveaux, classes, matières, élèves, cours, devoirs, devoirs rendus (dont en retard) et non rendus (dont après la date limite) ;
  - classes par niveau, matières par classe ; élèves par niveau (anneau), par classe et par matière ;
  - tableau « Vos matières » (10 par page) avec classe, niveau et codes ;
  - vue d'ensemble par matière et cours par chapitre (anneau) ;
  - résumé de l'analyse : réussite moyenne, élèves à aider, erreur la plus fréquente, et un lien vers la page d'analyse.
- **Analyse de la classe** (page à part, et onglet « Analyse IA » de chaque matière) :
  - élèves actifs, réussite, indices par exercice, élèves à aider ;
  - **erreurs fréquentes** (ex. « 64 % se trompent de signe ») ;
  - **conseil de l'IA pour demain** : quoi revoir, un exemple à faire au tableau, qui aider ;
  - élèves qui ont besoin d'aide et élèves autonomes ;
  - **résultats par élève** et **résultats par devoir** (rendus, retards, réussite, indices).
- **Assistant IA** : un chat comme ChatGPT ou Claude. Le professeur choisit la matière, puis demande par exemple « Prépare un cours sur les fractions avec 3 exercices et le corrigé ». La réponse s'affiche en direct et la discussion est gardée dans les **Récents**, rangée par matière.
  - **Publier en PDF** : la réponse devient un cours PDF propre, rangé dans un chapitre et visible par les élèves.
  - **Créer un devoir** : l'IA récupère les exercices et les réponses ; le formulaire de devoir s'ouvre déjà rempli, le professeur relit et publie.

### Espace élève
- **Même interface** que le professeur : barre latérale (Mes matières, Mes devoirs), langue et notifications en haut.
- **Mes matières** : les matières rejointes, en cartes. Le bouton **Rejoindre une matière** demande le code d'invitation.
- **Page d'une matière** : onglet **Cours** (rangés par chapitre) et onglet **Devoirs**, avec un filtre par semaine : Toutes les dates, Semaine passée, Cette semaine, Semaine prochaine.
- **Mes devoirs** : tous les devoirs, en trois onglets : À faire, Manquants, Rendus.
- **Faire un devoir** : l'élève lit les consignes et les fichiers, écrit ses réponses et peut **demander un indice** (dans la limite du professeur). Il peut joindre une photo ou un PDF de son travail. Puis **Rendre le devoir** (un seul rendu).
- **Correction** : chaque réponse est notée **Juste** ou **À revoir**, même écrite autrement (`4` et `x = 4`, `4/5` et `8/10`, `0,5` et `1/2`). L'élève ne voit jamais la réponse attendue.

### Notifications
- Une **cloche** avec un badge rouge montre les nouveautés des 14 derniers jours :
  - professeur : un élève a rejoint une matière, un élève a rendu un devoir (à temps ou en retard, avec son score) ;
  - élève : nouveau cours, nouveau devoir, devoir qui se termine bientôt.
- Un clic ouvre la page concernée.

### Langues : français, anglais, arabe
- Le bouton avec un globe, en haut de chaque page, change toute l'application : menus, messages, e-mails, réponses de l'IA.
- En arabe, l'application passe de droite à gauche, et les cours PDF en arabe aussi.
- Le choix est gardé dans un cookie (`pensa_lang`). Les textes écrits par les utilisateurs restent dans leur langue.

### Sur téléphone
- Toutes les pages s'adaptent à l'écran ; la barre latérale s'ouvre avec le bouton menu.

## L'IA de Pensa

Pensa choisit l'IA tout seul, dans cet ordre :

| | IA | Prix | Quand |
|---|---|---|---|
| 1 | **Claude** (Anthropic) | payant à l'usage, meilleure qualité | si `ANTHROPIC_API_KEY` est remplie avec une vraie clé (`sk-ant-…`) |
| 2 | **Gemini** (Google) | **clé gratuite** avec des limites par minute et par jour ; rapide | si `GEMINI_API_KEY` est remplie |
| 3 | **Ollama** avec `qwen2.5:3b` | **gratuit**, sans clé, sans limite, marche sans internet | sinon (déjà lancé avec Docker) |
| 4 | Sans IA | gratuit | si aucune IA n'est disponible : conseils, indices et correction simples |

- Avec Docker, le service `ollama` démarre avec l'application, et `ollama-pull` télécharge le modèle **la première fois** (environ 2 Go). Pendant ce téléchargement, Pensa utilise les réponses simples sans IA ; l'assistant de cours affiche « Le modèle IA gratuit est en cours de téléchargement ».
- Il faut environ **4 Go de RAM libre**. Sans carte graphique, un indice prend quelques secondes et une longue réponse de l'assistant peut prendre une minute ou plus.
- Garde-fous : Pensa vérifie qu'un indice ne contient pas la réponse attendue (sinon il donne un indice simple), une réponse égale à la réponse attendue est toujours comptée juste, et les formules LaTeX sont remises en texte simple. Les photos et les PDF des exercices ne sont lus que par Claude.
- **Gemini** : créez une clé gratuite sur https://aistudio.google.com/apikey, mettez `GEMINI_API_KEY=votre-cle` dans `.env`, puis `docker compose up -d`. Les réponses arrivent en quelques secondes. Si la limite gratuite est atteinte ou si la clé est refusée, Pensa utilise Ollama pour cette réponse. Le modèle se change avec `GEMINI_MODEL` (par défaut `gemini-flash-latest`, qui suit le dernier modèle Flash).
- Si Claude refuse la clé (clé fausse ou expirée), Pensa passe tout seul à Gemini ou Ollama jusqu'au prochain redémarrage. Une clé d'exemple (pas `sk-ant-…`) est ignorée.
- Pour voir l'IA utilisée : `http://localhost:3000/api/health` (champ `ia`).
- Pour un meilleur modèle gratuit (plus lent) : `OLLAMA_MODEL=qwen2.5:7b` dans `.env`, puis `docker compose up -d`.

## Technologies

| Partie | Outil |
|---|---|
| Front-end | Next.js 16 (App Router), React 19, TypeScript |
| Design | Tailwind CSS 4, composants shadcn/ui (Radix), icônes Lucide, graphiques Recharts, police Inter |
| Back-end | Server Actions et routes API Next.js |
| Base de données | PostgreSQL 16 et Drizzle ORM (migrations SQL dans `drizzle/`) |
| Authentification | jose (JWT) et bcryptjs |
| E-mails | Nodemailer (Mailpit pour les tests) |
| IA | API Claude (`@anthropic-ai/sdk`), API Gemini (REST), Ollama (`qwen2.5:3b`, local et gratuit) |
| PDF | pdfkit (cours PDF, avec l'arabe de droite à gauche) |
| Lancement | Docker et Docker Compose |

## Démarrer avec Docker (recommandé)

Il faut seulement **Docker Desktop** (ou Docker + Docker Compose).

**1. Récupérer le projet**

```bash
git clone https://github.com/CompteDeve/Pense.git
```

```bash
cd Pense
```

**2. (Facultatif) Choisir l'IA et un secret**

Créez un fichier `.env` à côté de `docker-compose.yml`. Par exemple, avec une clé Gemini gratuite (voir « L'IA de Pensa ») :

```bash
echo "GEMINI_API_KEY=votre-cle" >> .env
```

```bash
echo "AUTH_SECRET=$(openssl rand -hex 32)" >> .env
```

Sans aucune clé, Pensa utilise **Ollama**, une IA gratuite déjà prévue dans Docker.

**3. Lancer l'application**

```bash
docker compose up -d --build
```

Au premier lancement, la base de données est créée et des **données de démo** sont ajoutées.

**4. Ouvrir**

| Adresse | Contenu |
|---|---|
| http://localhost:3000 | L'application Pensa |
| http://localhost:8026 | Mailpit : la boîte mail de test (les codes « mot de passe oublié » arrivent ici) |

**Erreur « port is already allocated » ?**

Un autre programme utilise déjà ce port. Créez un fichier `.env` et choisissez d'autres ports, par exemple :

```env
APP_PORT=3001
MAIL_PORT=8027
SMTP_PORT_HOST=1027
DB_PORT=5434
```

Puis relancez : `docker compose down` puis `docker compose up -d`.

**Comptes de démo**

| Rôle | E-mail | Mot de passe |
|---|---|---|
| Professeur | `prof@pensa.app` | `Pensa2026!` |
| Élève | `yanis@eleve.pensa.app` (ou `sara@…`, `adam@…`) | `Eleve2026!` |

Le professeur de démo a une classe complète (25 élèves, devoirs rendus, erreurs fréquentes) : c'est le plus simple pour voir le tableau de bord et l'analyse de la classe.

### Commandes Docker utiles

Voir les logs de l'application :

```bash
docker compose logs -f app
```

Arrêter :

```bash
docker compose down
```

Tout effacer (base de données et fichiers déposés compris) :

```bash
docker compose down -v
```

Reconstruire après une modification du code :

```bash
docker compose up -d --build app
```

Lancer sans les données de démo :

```bash
SEED_DEMO=false docker compose up -d --build
```

## Développer sans Docker pour l'application

Il faut Node.js 22. On garde Docker seulement pour PostgreSQL et Mailpit.

```bash
docker compose up -d db mailpit
```

```bash
cp .env.example .env
```

```bash
npm install
```

```bash
npm run db:migrate
```

```bash
npm run db:seed
```

```bash
npm run dev
```

Puis ouvrez http://localhost:3000.

| Commande | Rôle |
|---|---|
| `npm run dev` | Serveur de développement |
| `npm run build` | Build de production |
| `npm run lint` | Vérifier le code |
| `npm run typecheck` | Vérifier les types TypeScript |
| `npm run db:generate` | Créer une migration après une modification de `src/lib/db/schema.ts` |
| `npm run db:migrate` | Appliquer les migrations |
| `npm run db:seed` | Ajouter les données de démo |

## Variables d'environnement

Voir `.env.example`. Les principales :

| Variable | Rôle |
|---|---|
| `DATABASE_URL` | Connexion PostgreSQL |
| `AUTH_SECRET` | Secret des sessions (32 caractères minimum) — **à changer en production** |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM` | Envoi des e-mails. Sans `SMTP_HOST`, le code s'affiche dans les logs du serveur |
| `ANTHROPIC_API_KEY` | Clé de l'API Claude (facultatif) |
| `ANTHROPIC_MODEL` | Modèle Claude utilisé (par défaut `claude-opus-5-5`) |
| `GEMINI_API_KEY` | Clé Gemini (facultatif ; gratuite sur Google AI Studio) |
| `GEMINI_MODEL` | Modèle Gemini (par défaut `gemini-flash-latest`) |
| `OLLAMA_URL` | Adresse d'Ollama, l'IA gratuite (dans Docker : `http://ollama:11434`, déjà réglé) |
| `OLLAMA_MODEL` | Modèle Ollama (par défaut `qwen2.5:3b` ; `qwen2.5:7b` est meilleur mais plus lent) |
| `UPLOAD_DIR`, `MAX_UPLOAD_MB` | Dossier et taille maximum des fichiers déposés |
| `SEED_DEMO` | `true` pour créer les données de démo au démarrage du conteneur |
| `COOKIE_SECURE` | `true` en production derrière HTTPS |

## Organisation du code

```
src/
├── app/
│   ├── page.tsx                  → page d'accueil
│   ├── (auth)/                   → inscription, connexion, mot de passe oublié (e-mail, code, nouveau mot de passe)
│   ├── prof/                     → espace professeur : tableau de bord, niveaux et classes, matières,
│   │                               page d'une matière, analyse de la classe, assistant IA
│   ├── eleve/                    → espace élève : mes matières, page d'une matière, mes devoirs, faire un devoir
│   └── api/                      → dépôt et lecture des fichiers, chat de l'assistant, état du serveur (/api/health)
├── components/
│   ├── ui/                       → composants shadcn/ui
│   ├── layout/                   → barre latérale, langue, notifications
│   ├── prof/                     → composants de l'espace professeur (graphiques, formulaires, analyse, assistant)
│   └── brand/                    → logo
└── lib/
    ├── db/schema.ts              → tables de la base de données
    ├── actions/                  → actions serveur (comptes, niveaux, matières, cours, devoirs, rendus, IA)
    ├── auth/                     → sessions et mots de passe
    ├── i18n/                     → langues (fr, en, ar) : le texte français sert de clé
    ├── llm.ts                    → choix de l'IA (Claude, Gemini, Ollama) et secours automatique
    ├── gemini.ts                 → appels à l'API Gemini
    ├── ai.ts                     → conseil de l'IA pour le prochain cours
    ├── tutor.ts                  → indices et correction des devoirs
    ├── assistant.ts              → assistant IA (chat en direct, création de devoir)
    ├── stats.ts                  → chiffres du tableau de bord et de l'analyse
    ├── student.ts                → données de l'espace élève
    ├── notifications.ts          → notifications de la cloche
    ├── plain-math.ts             → formules LaTeX remises en texte simple
    └── pdf.ts                    → création des cours PDF
assets/fonts/                     → police DejaVu (accents, arabe et symboles de maths dans les PDF)
scripts/                          → migrations et données de démo
drizzle/                          → migrations SQL
```
