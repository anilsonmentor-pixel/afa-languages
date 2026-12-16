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

## Use in a web browser

The project also includes a small Portuguese chat website:

```bash
uvicorn afa_agent.web:app --reload
```

Open `http://127.0.0.1:8000`. The browser does not receive the OpenAI API key,
and chat history stays in the current browser tab only. The server sends chat
messages to the configured model provider; do not enter sensitive personal or
payment information.

To publish it, create a Render web service from this repository using the
included `render.yaml`. Set `OPENAI_API_KEY` as a secret environment variable
in Render, never in the repository or browser. Configure an API spending limit
with your provider before making the public link available. Hosting and model
usage may incur separate charges.

## Project layout

- `src/afa_agent/graph.py` builds and invokes the LangGraph workflow.
- `src/afa_agent/prompts.py` contains the AFA business policy and agent instructions.
- `src/afa_agent/web.py` provides the web chat API.
- `src/afa_agent/static/index.html` contains the chat interface.
- `tests/` contains offline policy tests.

## Privacy and safety

Do not submit sensitive student or lead information. The starter has no CRM or
persistent chat storage. Review generated content, prices, and recommendations
before sharing them with customers. The model provider may process submitted
prompts according to your configured account and provider terms.
