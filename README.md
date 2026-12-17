<p align="center">
  <img src="public/logo.svg" width="88" alt="Logo Pensa" />
</p>

<h1 align="center">Pensa</h1>
<p align="center"><strong>L'IA qui fait réfléchir, pas copier.</strong><br/>Projet pour Ryze Hacks 2026 — thème « AI in Education ».</p>

---

## L'idée

- **L'élève** fait ses exercices avec un tuteur IA qui **ne donne jamais la réponse** : seulement des indices.
- **Le professeur** voit **les erreurs de toute la classe**, **qui a besoin d'aide**, et l'IA lui dit **quoi revoir demain**.

Cette version contient **l'espace professeur** et **l'espace élève** (comme Google Classroom) : l'élève rejoint une matière avec un code, lit les cours, fait les devoirs avec des indices de l'IA et les rend.

## Fonctionnalités

**Comptes**
- Inscription en choisissant **Professeur** ou **Élève** (nom d'utilisateur, e-mail, mot de passe), puis connexion avec l'e-mail et le mot de passe.
- Connexion avec l'e-mail **ou** le nom d'utilisateur.
- **Mot de passe oublié** en 3 pages : 1) on entre son e-mail, 2) on entre le code à 6 chiffres reçu (valable 15 min, 5 essais max ; si le code est faux, un message d'erreur s'affiche et le champ se vide), 3) si le code est correct, on choisit un nouveau mot de passe.
- Sessions sécurisées (cookie `httpOnly` signé), mots de passe chiffrés avec bcrypt.
- Chaque utilisateur est envoyé vers **son espace** ; un élève ne peut pas ouvrir l'espace professeur.

**Langues : français, anglais, arabe**
- Un bouton avec un globe, en haut de chaque page, permet de choisir **Français**, **English** ou **العربية**. Toute l'application change de langue (menus, pages, messages d'erreur, e-mails, conseils de l'IA, réponses de l'assistant).
- En arabe, la page passe de droite à gauche (RTL) : menu à droite, textes alignés à droite. Les cours PDF écrits en arabe sont aussi mis en page de droite à gauche.
- Le choix est gardé dans un cookie (`pensa_lang`, 1 an). Les contenus écrits par les utilisateurs (noms de matières, titres de cours…) restent dans la langue où ils ont été écrits.

**Notifications**
- Une cloche en haut de l'application montre les nouveautés des 14 derniers jours, avec un badge rouge pour les non lues :
  - professeur : un élève a rejoint une matière ; un élève a rendu un devoir (bouton « Rendre le devoir »), avec la date, le statut **À temps** ou **En retard** (par rapport à la date limite) et le nombre d'exercices réussis ;
  - élève : nouveau cours, nouveau devoir, devoir pas encore rendu qui se termine bientôt. Un clic ouvre le cours ou le devoir.
- Ouvrir la liste marque les notifications comme lues.

**Espace professeur**
- **Niveaux et classes** (avant les matières) : le professeur crée ses niveaux depuis une liste — Primaire, Collège, Lycée, Universitaire (le nom s'affiche dans la langue choisie). Dans chaque niveau, il crée des classes choisies dans la liste des classes de ce niveau (ex. « 3ème année collège »), avec un groupe facultatif (ex. « B ») ou un nom libre (« Autre »). Ordre : **Niveau → Classe → Matière**.
- **Matières** : nom*, classe* (choisie parmi les classes créées), description, couleur. Chaque matière reçoit **deux codes uniques** qui ne changent jamais :
  - le **code d'invitation** (ex. `MAT-7K3QX9`), à partager avec les élèves (comme Google Classroom) : bouton « Copier l'invitation », et sur téléphone un bouton « Partager » (WhatsApp, SMS, e-mail…) ;
  - le **code matière** court (ex. `MAT482`), qui identifie la matière dans les tableaux et les graphiques.
- **Chapitres** : chaque matière est organisée en chapitres (nom, description). Pensa les numérote tout seul : « Chapitre 1 », « Chapitre 2 »… en titre, le nom donné par le professeur en sous-titre, puis les cours du chapitre. On crée un chapitre, puis on ajoute les cours dedans. Le graphique en anneau « Cours par chapitre » est dans le tableau de bord.
- **Cours** (dans un chapitre) : dépôt de fichiers (PDF, Word, PowerPoint, Excel, images, vidéos, audio, ZIP — 100 Mo max, avec barre de progression) ou de liens (YouTube…).
- **Devoirs** : titre, consignes, date limite, nombre maximum d'indices, liste d'exercices avec la réponse attendue. Option **« Refuser les rendus après la date limite »** : après la date, l'élève ne peut plus rendre le devoir (il reste « Manquant », avec un cadenas). Sans cette option, l'élève peut rendre en retard. Règle fixe : l'IA ne donne jamais la réponse.
  - **Fichiers** : le professeur peut joindre le devoir complet (PDF ou photo), et une photo ou un PDF à chaque exercice. Un exercice peut avoir un énoncé écrit, un fichier, ou les deux. Formats : PDF, PNG, JPG, WEBP, GIF — 10 Mo max par fichier. Seuls le professeur et les élèves inscrits peuvent ouvrir ces fichiers.
  - **Rendus** : sur chaque devoir, « Voir les rendus » montre chaque élève avec son statut (À faire, Manquant, Rendu, Rendu en retard), la date, le score et le fichier rendu.
- **Élèves** : liste des inscrits, réussite, indices utilisés, statut (À aider / En progrès / Autonome), possibilité de retirer un élève.
- **Tableau de bord** :
  - graphique « Classes par niveau » et graphique « Matières par classe » ;
  - **Vos élèves** : élèves par niveau (anneau), élèves par classe (barres) et élèves par matière (classement) ;
  - nombre de niveaux, de classes, de matières, d'élèves, de cours et de devoirs ;
  - **devoirs rendus** (dont en retard) et **devoirs non rendus** (dont après la date limite), pour tous les élèves inscrits. Un devoir est « rendu » quand l'élève a cliqué sur « Rendre le devoir » ;
  - tableau « Vos matières » : les 10 plus récentes d'abord (avec la classe, le niveau, le code matière, le code d'invitation et la date de création) ; les flèches en haut et en bas affichent les 10 suivantes ou précédentes ;
  - graphique en anneau « Cours par chapitre » pour chaque matière ;
  - graphique par matière : l'axe affiche le code matière court (pas de texte qui se chevauche) ; le vrai nom s'affiche au survol ou au toucher ;
  - **erreurs fréquentes de la classe** (ex. « 64 % se trompent de signe ») ;
  - **élèves qui ont besoin d'aide** et **élèves autonomes** ;
  - **conseil de l'IA pour le prochain cours** (Claude ou Ollama, voir « L'IA de Pensa »). Sans IA, Pensa donne un conseil simple calculé avec des règles.
- **Assistant de cours (IA)** : une interface comme ChatGPT (« Nouveau chat » et l'historique des discussions à gauche). Le professeur discute avec l'IA pour préparer son cours de A à Z (plan, explications, exemples, exercices, corrigés, évaluation). Il peut poser des questions et demander des changements. Les conversations sont sauvegardées.
  - **Publier en PDF** : une réponse de l'IA devient un cours PDF propre, rangé dans un chapitre (existant ou nouveau) de la matière choisie, et visible par les élèves.
  - **Créer un devoir** : l'IA récupère les exercices et les réponses de la réponse ; le formulaire de devoir s'ouvre déjà rempli, le professeur relit puis publie.
  - Cette partie marche avec Claude ou avec Ollama (gratuit). Sans aucune IA, la page explique comment l'activer.

### Espace élève

- **Même interface que le professeur** : barre latérale à gauche (« Mes matières », « Mes devoirs », le nom de l'élève et la déconnexion en bas), langue et notifications en haut ; sur téléphone, la barre latérale s'ouvre avec le bouton menu.
- **Mes devoirs** : tous les devoirs de toutes les matières, en trois onglets (À faire, Manquants, Rendus), avec le même filtre par semaine.
- **Mes matières** : seulement les matières rejointes, en cartes (nom, classe · niveau, professeur, nombre de cours et de devoirs, devoirs à faire ou manquants). Le bouton **Rejoindre une matière** ouvre une fenêtre pour entrer le code d'invitation du professeur.
- **Page d'une matière** : onglet **Cours** (les cours rangés par chapitre, à ouvrir) et onglet **Devoirs** (chaque devoir avec son statut). Filtre par semaine de la date limite : **Toutes les dates**, **Semaine passée**, **Cette semaine**, **Semaine prochaine** (les semaines commencent le lundi).
- **Statuts d'un devoir** : **À faire** (pas rendu, date limite pas passée), **Manquant** (pas rendu, date limite passée), **Rendu**, **Rendu en retard** (rendu après la date limite).
- **Faire un devoir** : l'élève lit les consignes et les fichiers du professeur, écrit sa réponse à chaque exercice et peut **demander un indice** à l'IA (jamais la réponse), dans la limite fixée par le professeur. Il peut ajouter une photo ou un PDF de son travail sur papier (obligatoire si le devoir n'a pas d'exercice). Puis **Rendre le devoir** : un seul rendu, les réponses ne changent plus.
- **Correction** : l'IA corrige chaque réponse (même écrite autrement : `4`, `x = 4`…) et note l'erreur pour les statistiques du professeur. Sans IA, Pensa compare simplement avec la réponse attendue, et les indices sont des conseils simples (relire l'énoncé, chercher la première étape…). L'élève voit « Juste » ou « À revoir », jamais la réponse attendue.

## L'IA de Pensa

Pensa choisit l'IA tout seul, dans cet ordre :

| | IA | Prix | Quand |
|---|---|---|---|
| 1 | **Claude** (Anthropic) | payant à l'usage, meilleure qualité | si `ANTHROPIC_API_KEY` est remplie avec une vraie clé (`sk-ant-…`) |
| 2 | **Gemini** (Google) | **clé gratuite** avec des limites par minute et par jour ; rapide | si `GEMINI_API_KEY` est remplie |
| 3 | **Ollama** avec `qwen2.5:3b` | **gratuit**, sans clé, sans limite, marche sans internet | sinon (déjà lancé avec Docker) |
| 4 | Sans IA | gratuit | si aucune des deux n'est disponible : conseils, indices et correction simples |

- Avec Docker, le service `ollama` démarre avec l'application, et `ollama-pull` télécharge le modèle **la première fois** (environ 2 Go). Pendant ce téléchargement, Pensa utilise les réponses simples sans IA ; l'assistant de cours affiche « Le modèle IA gratuit est en cours de téléchargement ».
- Il faut environ **4 Go de RAM libre**. Sans carte graphique, un indice prend quelques secondes et une longue réponse de l'assistant peut prendre une minute ou plus.
- Le petit modèle gratuit est moins précis que Claude. Pensa vérifie donc qu'un indice ne contient pas la réponse attendue (sinon il donne un indice simple), et une réponse identique à la réponse attendue est toujours comptée juste. Les photos et les PDF des exercices ne sont lus que par Claude.
- **Gemini** : créez une clé gratuite sur https://aistudio.google.com/apikey, mettez `GEMINI_API_KEY=votre-cle` dans `.env`, puis `docker compose up -d`. Les réponses arrivent en quelques secondes. Si la limite gratuite est atteinte ou si la clé est refusée, Pensa utilise Ollama pour cette réponse. Le modèle se change avec `GEMINI_MODEL` (par défaut `gemini-flash-latest`, qui suit le dernier modèle Flash).
- Si Claude refuse la clé (clé fausse ou expirée), Pensa passe tout seul à Gemini ou Ollama jusqu'au prochain redémarrage. Une clé d'exemple (pas `sk-ant-…`) est ignorée.
- Pour voir l'IA utilisée : `http://localhost:3000/api/health` (champ `ia`).
- Pour un meilleur modèle gratuit (plus lent) : `OLLAMA_MODEL=qwen2.5:7b` dans `.env`, puis `docker compose up -d`.

## Technologies

| Partie | Outil |
|---|---|
| Front-end | Next.js 16 (App Router), React 19, TypeScript |
| Design | Tailwind CSS 4, composants shadcn/ui (Radix), icônes Lucide, graphiques Recharts, police Inter |
| Back-end | Server Actions + routes API Next.js |
| Base de données | PostgreSQL 16 + Drizzle ORM (migrations SQL dans `drizzle/`) |
| Authentification | jose (JWT) + bcryptjs |
| E-mails | Nodemailer (Mailpit en local) |
| IA | Ollama (gratuit, local, modèle `qwen2.5:3b` par défaut) ou API Claude (`@anthropic-ai/sdk`) |
| Lancement | Docker + Docker Compose |

## Démarrer avec Docker (recommandé)

Il faut seulement **Docker Desktop** (ou Docker + Docker Compose).

**1. Récupérer le projet**

```bash
git clone https://github.com/CompteDeve/pense.git
```

```bash
cd pense
```

**2. (Facultatif) Ajouter une clé Claude et un secret**

Créez un fichier `.env` à côté de `docker-compose.yml` :

```bash
echo "ANTHROPIC_API_KEY=votre-cle" >> .env
```

```bash
echo "AUTH_SECRET=$(openssl rand -hex 32)" >> .env
```

Sans clé Claude, Pensa utilise **Ollama**, une IA gratuite déjà prévue dans Docker (voir « L'IA de Pensa » plus bas).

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
| `ANTHROPIC_API_KEY` | Clé de l'API Claude (facultatif ; obligatoire pour l'assistant de cours) |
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
│   ├── (auth)/                   → connexion, inscription, mot de passe oublié, vérification du code, nouveau mot de passe
│   ├── prof/                     → espace professeur (tableau de bord, niveaux et classes, matières, page d'une matière, assistant de cours)
│   ├── eleve/                    → espace élève (mes matières, page d'une matière, faire et rendre un devoir)
│   └── api/                      → dépôt et téléchargement de fichiers, chat de l'assistant, état du serveur
├── components/
│   ├── ui/                       → composants shadcn/ui
│   ├── layout/                   → barre latérale (professeur et élève), langue, notifications
│   ├── prof/                     → composants de l'espace professeur
│   └── brand/                    → logo
└── lib/
    ├── db/schema.ts              → tables de la base de données
    ├── actions/                  → actions serveur (comptes, matières, cours, devoirs, IA)
    ├── auth/                     → sessions et mots de passe
    ├── i18n/                     → langues (fr, en, ar) : dictionnaires dans i18n/messages/, le texte français sert de clé
    ├── notifications.ts          → notifications de la cloche
    ├── stats.ts                  → calculs du tableau de bord
    ├── llm.ts                    → choix de l'IA (Claude ou Ollama) et appels à Ollama
    ├── ai.ts                     → conseil de l'IA
    ├── tutor.ts                  → indices et correction des devoirs (IA, ou sans IA)
    ├── student.ts                → données de l'espace élève
    ├── assistant.ts              → assistant de cours (chat en direct, création de devoir)
    └── pdf.ts                    → création des cours PDF
assets/fonts/                     → police DejaVu (accents et symboles de maths dans les PDF)
scripts/                          → migrations et données de démo
drizzle/                          → migrations SQL
```

## Prochaine étape

Une page « Mes progrès » pour l'élève (réussite par chapitre, erreurs fréquentes), et un commentaire du professeur sur chaque rendu.
