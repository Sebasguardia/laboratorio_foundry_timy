import os
import re

from dotenv import load_dotenv
from flask import Flask, jsonify, request
from azure.identity import DefaultAzureCredential
from azure.ai.projects import AIProjectClient

load_dotenv()

app = Flask(__name__, static_folder="static")

# Conexión con el proyecto de Microsoft Foundry (usa la sesión de "az login")
project = AIProjectClient(
    endpoint=os.environ["FOUNDRY_PROJECT_ENDPOINT"],
    credential=DefaultAzureCredential(),
    allow_preview=True,
)

# El frontend envía "agente1" o "agente2"; aquí se traducen al nombre real en Foundry
AGENTS = {
    "agente1": os.environ["AGENT_1_NAME"],
    "agente2": os.environ["AGENT_2_NAME"],
}

MAX_MESSAGE_LENGTH = 2000
_clients = {}


def get_client(agent_key):
    """Cliente enlazado al agente elegido (se reutiliza)."""
    if agent_key not in _clients:
        _clients[agent_key] = project.get_openai_client(agent_name=AGENTS[agent_key])
    return _clients[agent_key]


def clean_reply(text):
    """Quita marcas de citas de la búsqueda de archivos, si aparecen en el texto."""
    return re.sub(r"【[^】]*】", "", text or "").strip()


@app.get("/")
def inicio():
    return app.send_static_file("index.html")


@app.post("/api/chat")
def chat():
    data = request.get_json(silent=True) or {}
    agent_key = data.get("agent")
    message = data.get("message")
    conversation_id = data.get("conversation_id")

    if agent_key not in AGENTS:
        return jsonify({"error": "Agente no válido"}), 400

    if not isinstance(message, str) or not message.strip():
        return jsonify({"error": "Mensaje no válido"}), 400

    if len(message) > MAX_MESSAGE_LENGTH:
        return jsonify({"error": "El mensaje es demasiado largo"}), 400

    if conversation_id is not None and not isinstance(conversation_id, str):
        return jsonify({"error": "Conversación no válida"}), 400

    try:
        client = get_client(agent_key)

        # La memoria se mantiene encadenando respuestas (previous_response_id).
        # "conversation_id" guarda aqui el id de la ultima respuesta.
        kwargs = {"previous_response_id": conversation_id} if conversation_id else {}

        response = client.responses.create(
            input=[{"role": "user", "content": message.strip()}],
            **kwargs,
        )

        return jsonify({
            "reply": clean_reply(response.output_text) or "Sin respuesta",
            "conversation_id": response.id,
        })

    except Exception:
        app.logger.exception("Error al consultar Foundry")
        return jsonify({"error": "No se pudo consultar el agente. Intenta nuevamente."}), 502


if __name__ == "__main__":
    app.run(debug=True, use_reloader=False)