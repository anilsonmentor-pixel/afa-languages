import os
from typing import Annotated, TypedDict

from langchain_core.messages import AnyMessage, BaseMessage, SystemMessage
from langchain_openai import ChatOpenAI
from langgraph.graph import END, START, StateGraph
from langgraph.graph.message import add_messages

from afa_agent.prompts import SYSTEM_PROMPT


class AgentState(TypedDict):
    messages: Annotated[list[AnyMessage], add_messages]


def _respond(state: AgentState) -> dict[str, list[BaseMessage]]:
    model_name = os.getenv("OPENAI_MODEL", "gpt-4o-mini")
    model = ChatOpenAI(model=model_name, temperature=0)
    response = model.invoke([SystemMessage(content=SYSTEM_PROMPT), *state["messages"]])
    return {"messages": [response]}


def build_graph():
    """Create the single-turn AFA assistant graph."""
    workflow = StateGraph(AgentState)
    workflow.add_node("respond", _respond)
    workflow.add_edge(START, "respond")
    workflow.add_edge("respond", END)
    return workflow.compile()


def answer_messages(messages: list[dict[str, str]]) -> str:
    """Generate a response using the supplied conversation messages."""
    if not os.getenv("OPENAI_API_KEY"):
        raise RuntimeError(
            "OPENAI_API_KEY is missing. Add it to your environment or .env file."
        )
    result = build_graph().invoke({"messages": messages})
    return str(result["messages"][-1].content)


def answer(question: str) -> str:
    """Generate an answer for one user request."""
    return answer_messages([{"role": "user", "content": question}])
