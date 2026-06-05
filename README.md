# MAJOBAR — Server

Backend REST API per il sito web del bar Majobar, sviluppato con **Node.js** ed **Express**.  
Gestisce autenticazione JWT, menu, prenotazioni, utenti e notifiche email automatiche.

---

## Architettura — MVC

Il MAJOBAR-Server segue il pattern **Model-View-Controller**:

```
src/
├── config/
│   └── db.js              # Model: pool di connessioni MySQL
|
├── controllers/           # Controller: logica di business per ogni risorsa
│   ├── authController.js
│   ├── menuController.js
│   ├── reservationController.js
│   └── userController.js
|
├── middleware/
│   └── auth.js            # Middleware: verifyToken, isAdmin
|
├── routes/                # Router: mapping URL → Controller
│   ├── auth.js
│   ├── menu.js
│   ├── reservations.js
│   └── users.js
|
├── services/
│   └── email.js           # Servizio: invio email con Nodemailer
|
└── server.js              # Entry point
```

---

## Moduli installati

### Dipendenze (`dependencies`)

|      Modulo      | Versione |                                   Descrizione                                  |
|------------------|----------|--------------------------------------------------------------------------------|
| **express**      | ^4.19.2  | Framework web per Node.js — gestione route e middleware                        |
| **mysql2**       | ^3.9.7   | Driver MySQL con supporto Promise e query parametrizzate                       |
| **bcrypt**       | ^5.1.1   | Hashing sicuro delle password (algoritmo bcrypt, 10 rounds)                    |
| **jsonwebtoken** | ^9.0.2   | Generazione e verifica dei token JWT per l'autenticazione                      |
| **nodemailer**   | ^8.0.5   | Invio email via SMTP — usato per notifiche conferma/cancellazione prenotazione |
| **cors**         | ^2.8.5   | Middleware CORS — abilita le richieste cross-origin dal client React           |
| **dotenv**       | ^16.4.5  | Caricamento variabili d'ambiente dal file `.env`                               |

### Dipendenze di sviluppo (`devDependencies`)

|      Modulo      | Versione |                                   Descrizione                                  |
|------------------|----------|--------------------------------------------------------------------------------|
| **nodemon**      | ^3.1.4   | Riavvio automatico del server a ogni modifica del codice                       |

---

## Avvio

```bash
# Installazione dipendenze
npm install

# Sviluppo (con riavvio automatico)
npm run dev

# Produzione
npm start
```

### Prerequisiti

1. MySQL in esecuzione con il database `majobar` creato (vedi schema SQL)
2. File `.env` compilato con le credenziali reali

---

## Endpoint API

| Metodo |            Endpoint            | Auth  |                    Descrizione                   |
|--------|--------------------------------|-------|--------------------------------------------------|
| POST   | `/api/auth/register`           | ————— | Registrazione nuovo utente                       |
| POST   | `/api/auth/login`              | ————— | Login, restituisce JWT                           |
| GET    | `/api/auth/me`                 | JWT   | Dati utente corrente                             |
| PATCH  | `/api/auth/password`           | JWT   | Cambio password                                  |
| GET    | `/api/menu`                    | ————— | Lista elementi menu (con filtro categoria)       |
| GET    | `/api/menu/:id`                | ————— | Singolo elemento menu                            |
| POST   | `/api/menu`                    | ADMIN | Crea elemento menu                               |
| PUT    | `/api/menu/:id`                | ADMIN | Modifica elemento menu                           |
| DELETE | `/api/menu/:id`                | ADMIN | Elimina elemento menu                            |
| GET    | `/api/reservations`            | JWT   | Lista prenotazioni (admin: tutte; user: proprie) |
| POST   | `/api/reservations`            | JWT   | Crea prenotazione                                |
| PATCH  | `/api/reservations/:id/status` | ADMIN | Aggiorna stato prenotazione                      |
| DELETE | `/api/reservations/:id`        | JWT   | Elimina prenotazione                             |
| GET    | `/api/users`                   | ADMIN | Lista utenti                                     |
| GET    | `/api/users/:id`               | ADMIN | Singolo utente                                   |
| PATCH  | `/api/users/:id/role`          | ADMIN | Cambia ruolo utente                              |
| DELETE | `/api/users/:id`               | ADMIN | Elimina utente                                   |

---

## Variabili d'ambiente (`.env`)

```env
PORT=3001
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=majobar
JWT_SECRET=
JWT_EXPIRES_IN=7d
CLIENT_ORIGIN=http://localhost:5173
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=
SMTP_PASS=
EMAIL_FROM_NAME=Majobar
EMAIL_FROM_ADDRESS=
```
