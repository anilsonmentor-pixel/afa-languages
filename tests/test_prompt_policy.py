import pytest

from afa_agent.graph import answer
from afa_agent.prompts import SYSTEM_PROMPT


def test_prompt_uses_only_current_official_prices():
    assert "BASIC" in SYSTEM_PROMPT
    assert "30.000 Kz" in SYSTEM_PROMPT
    assert "60.000 Kz" in SYSTEM_PROMPT
    assert "90.000 Kz" in SYSTEM_PROMPT
    assert "32.000 Kz" in SYSTEM_PROMPT
    assert "64.000 Kz" in SYSTEM_PROMPT
    assert "98.000 Kz" in SYSTEM_PROMPT
    assert "não são\npreços atuais" in SYSTEM_PROMPT


def test_prompt_requires_human_approval_for_external_actions():
    assert "Não publiques anúncios" in SYSTEM_PROMPT
    assert "exigem aprovação humana" in SYSTEM_PROMPT
    assert "Não alegues que guardaste dados" in SYSTEM_PROMPT


def test_answer_fails_clearly_without_api_key(monkeypatch):
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)

    with pytest.raises(RuntimeError, match="OPENAI_API_KEY is missing"):
        answer("Olá")
