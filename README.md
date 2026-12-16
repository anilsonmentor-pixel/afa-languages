# AFA Languages Marketing & Sales Agent

A Portuguese-language AI agent for marketing and sales support at AFA Languages. It uses LangGraph to answer prospective students, recommend only the official packages, draft marketing material, and prepare sales reports.

The agent is advisory only. It does not connect to a CRM, send messages, publish campaigns, spend advertising budget, confirm enrollments, or record payments. AFA staff must review and approve any external action.

## Requirements

- Python 3.10+
- An OpenAI API key

## Setup

```bash
python -m venv .venv
source .venv/bin/activate
pip install -e .
cp .env.example .env
```

Add your `OPENAI_API_KEY` to `.env`. Optionally set `OPENAI_MODEL` (defaults to `gpt-4o-mini`).

## Run

```bash
afa-agent
```

Type a sales question or marketing request in Portuguese. Enter `sair` to quit. The agent processes one request at a time and does not retain conversation history between requests.

## Example

```text
Tu: Quero melhorar o meu inglês para o trabalho. Que pacote recomendam?
Agente: ...
```

## Project layout

- `src/afa_agent/graph.py` builds and invokes the LangGraph workflow.
- `src/afa_agent/prompts.py` contains the AFA business policy and agent instructions.
- `tests/` contains offline policy tests.

## Privacy and safety

Do not submit sensitive student or lead information. The current starter has no CRM or storage integration. Review generated content, prices, and recommendations before sharing them with customers. The model provider may process submitted prompts according to your configured account and provider terms.
