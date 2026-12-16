from dotenv import load_dotenv

from afa_agent.graph import answer


def main() -> None:
    load_dotenv()
    print("AFA Languages Marketing & Sales Agent (escreve 'sair' para terminar)")
    while True:
        try:
            question = input("\nTu: ").strip()
        except (EOFError, KeyboardInterrupt):
            print()
            return
        if question.lower() in {"sair", "exit", "quit"}:
            return
        if not question:
            continue
        print(f"\nAgente: {answer(question)}")
