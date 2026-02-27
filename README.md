# G-COMM — La Filiera Cognitiva Autonoma per la Comunicazione

> **G-COMM** è un'infrastruttura cognitiva unificata che orchestra la comunicazione aziendale attraverso tre canali autonomi — email, voce e compliance — coordinati da un unico cervello strategico.

**Autore:** Roberto Romagnino — Growverse  
**Stato:** In sviluppo attivo  
**Licenza:** Proprietaria — Tutti i diritti riservati

---

## Architettura

G-COMM è un **monorepo** composto da cinque package interdipendenti che condividono un unico database cognitivo su Cloudflare D1.

```
G-COMM/
├── packages/
│   ├── shared/         → Database Unico Condiviso, Tipi, Utilità
│   ├── g-press/        → Redazione Digitale Autonoma (Email & PR)
│   ├── g-call/         → Ecosistema Vocale Autonomo (Chiamate Outbound)
│   ├── g-law/          → Gate Sistemico di Compliance
│   └── orchestrator/   → Direttore d'Orchestra Strategico
├── docs/               → White Papers e Documentazione
└── infra/              → Configurazione Cloudflare (D1, Workers, KV)
```

---

## I Moduli

### G-PRESS — La Redazione Digitale Autonoma

G-PRESS è il modulo di comunicazione scritta. Genera comunicati stampa, li personalizza per ogni giornalista, li invia con timing ottimale e apprende dai risultati. Il suo autopilota monitora i trend in tempo reale e genera contenuti editoriali senza intervento umano.

**Funzionalità principali:** Generazione AI di comunicati stampa, invio email massivo con Resend, tracking aperture e click, autopilota con trend detection, follow-up automatici, learning system, retargeting intelligente, knowledge base proprietaria.

### G-CALL — L'Ecosistema Vocale Autonomo

G-CALL è il modulo di comunicazione vocale. Tre agenti AI specializzati gestiscono l'intero ciclo di chiamate outbound: dalla ricerca dei lead alla chiusura dell'appuntamento.

| Agente | Ruolo | Funzione |
| :--- | :--- | :--- |
| **Il Cacciatore** | Lead Researcher | Ricerca, qualifica e prepara i briefing pre-chiamata |
| **Il Venditore** | Campaign Manager | Gestisce le campagne, esegue le chiamate, analizza i risultati |
| **Il Cervello** | Knowledge Specialist | Genera script dinamici, analizza i transcript, apprende dalle conversazioni |

### G-LAW — Il Gate Sistemico di Compliance

G-LAW non è un modulo aggiunto: è un gate sistemico che valida **ogni azione** del sistema prima dell'esecuzione. Nessuna email viene inviata, nessuna chiamata viene effettuata senza l'approvazione di G-LAW.

**Componenti:** Pre-Execution Validator (validazione in tempo reale), Audit Trail (registro immutabile di ogni decisione), Policy Manager (regole configurabili per modulo).

### Orchestrator — Il Direttore d'Orchestra Strategico

L'Orchestrator coordina tutti i moduli e implementa la **convergenza incrociata**: quando G-PRESS scopre che un giornalista ha cliccato un link, G-CALL lo chiama immediatamente. Quando G-CALL scopre un interesse specifico, G-PRESS genera contenuti mirati.

**Componenti:** Scheduler (task ricorrenti e cron jobs), HITL (coda di approvazione per il fondatore), Convergence Engine (apprendimento incrociato tra moduli).

---

## Il Database Unico Condiviso

Il cuore dell'invenzione è il **database unico condiviso** su Cloudflare D1 (SQLite). Ogni contatto ha un profilo unificato che include metriche da tutti i canali di comunicazione. Ogni evento diventa conoscenza comune.

Il database contiene 23 tabelle organizzate in 5 sezioni: Tabelle Condivise (contacts, knowledge_documents, app_settings), Tabelle G-PRESS (press_releases, email_tracking, autopilot_state, ecc.), Tabelle G-CALL (call_campaigns, call_logs, call_scripts), Tabelle G-LAW (glaw_audit_trail, glaw_policies, glaw_blacklist, glaw_rate_limits), Tabelle Orchestrator (orchestrator_tasks, convergence_log, hitl_queue).

---

## Setup

### Prerequisiti

- Node.js >= 18
- pnpm >= 8
- Account Cloudflare con D1

### Installazione

```bash
# Clona il repository
git clone https://github.com/Marcone1983/G-COMM.git
cd G-COMM

# Installa le dipendenze
pnpm install

# Copia e configura le variabili d'ambiente
cp .env.example .env

# Inizializza il database
pnpm db:migrate
```

### Sviluppo

```bash
# Avvia G-PRESS in modalità sviluppo
pnpm dev:g-press

# Avvia G-CALL in modalità sviluppo
pnpm dev:g-call

# Build di tutti i package
pnpm build
```

---

## Stack Tecnologico

| Tecnologia | Utilizzo |
| :--- | :--- |
| **TypeScript** | Linguaggio principale per tutto il sistema |
| **Cloudflare D1** | Database unico condiviso (SQLite) |
| **Cloudflare Workers** | Runtime serverless per le API |
| **Resend** | Provider email per G-PRESS |
| **Vapi / Twilio** | Provider vocale per G-CALL (in fase di integrazione) |
| **OpenAI / Anthropic** | LLM per generazione contenuti e analisi |
| **pnpm Workspaces** | Gestione monorepo |
| **Drizzle ORM** | ORM per il database |

---

## Proprietà Intellettuale

G-COMM è un'invenzione di Roberto Romagnino (Growverse). L'architettura a filiera cognitiva autonoma, il database unico condiviso e il motore di convergenza incrociata sono elementi innovativi protetti.

**Tutti i diritti riservati.**
