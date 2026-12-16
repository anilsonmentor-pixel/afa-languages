from fastapi.testclient import TestClient

from afa_agent.web import app


client = TestClient(app)


def test_homepage_serves_chat_interface():
    response = client.get("/")

    assert response.status_code == 200
    assert "AFA Languages" in response.text


def test_chat_reports_missing_api_key_without_exposing_details(monkeypatch):
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)

    response = client.post(
        "/api/chat",
        json={"messages": [{"role": "user", "content": "Olá"}]},
    )

    assert response.status_code == 503
    assert response.json() == {"detail": "O serviço ainda não está configurado."}


def test_chat_rejects_non_user_final_message():
    response = client.post(
        "/api/chat",
        json={"messages": [{"role": "assistant", "content": "Olá"}]},
    )

    assert response.status_code == 422
