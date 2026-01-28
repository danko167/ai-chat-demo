import json
from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from openai import OpenAI

from app.db.session import SessionLocal
from app.services import messages_service, settings_service, conversations_service

router = APIRouter()

def _safe_send(ws: WebSocket, payload: dict):
    return ws.send_text(json.dumps(payload))

def _extract_delta(event) -> str | None:
    etype = getattr(event, "type", None)
    if etype == "response.output_text.delta":
        delta = getattr(event, "delta", None)
        if isinstance(delta, str) and delta:
            return delta

    if isinstance(event, dict):
        if event.get("type") == "response.output_text.delta":
            delta = event.get("delta")
            if isinstance(delta, str) and delta:
                return delta

    return None

@router.websocket("/ws/chat")
async def ws_chat(websocket: WebSocket):
    await websocket.accept()

    client_id = (websocket.query_params.get("client_id") or "").strip()
    conversation_id = (websocket.query_params.get("conversation_id") or "").strip()

    if not client_id:
        await _safe_send(websocket, {"type": "error", "message": "Missing client_id"})
        await websocket.close(code=1008)
        return

    if not conversation_id:
        await _safe_send(websocket, {"type": "error", "message": "Missing conversation_id"})
        await websocket.close(code=1008)
        return

    client = OpenAI()

    # Validate conversation ownership once at connect time
    db = SessionLocal()
    try:
        try:
            conversations_service.get_conversation_or_404(db, client_id, conversation_id)
        except Exception:
            await _safe_send(
                websocket,
                {"type": "error", "message": "Conversation not found for this client."},
            )
            await websocket.close(code=1008)
            return
    finally:
        db.close()

    try:
        while True:
            raw = await websocket.receive_text()

            try:
                data = json.loads(raw)
            except json.JSONDecodeError:
                await _safe_send(websocket, {"type": "error", "message": "Invalid JSON"})
                continue

            if data.get("type") != "user_message":
                await _safe_send(websocket, {"type": "error", "message": "Unknown type"})
                continue

            content = (data.get("content") or "").strip()
            if not content:
                await _safe_send(websocket, {"type": "error", "message": "Empty content"})
                continue

            await _safe_send(websocket, {"type": "status", "state": "thinking"})

            db = SessionLocal()
            try:
                # Re-check ownership before writing (handles deleted/changed conv)
                conversations_service.get_conversation_or_404(db, client_id, conversation_id)

                s = settings_service.get_settings(db)
                model_name = s.model
                system_prompt = s.system_prompt or ""

                user_msg = messages_service.create_message(
                    db=db,
                    client_id=client_id,
                    conversation_id=conversation_id,
                    role="user",
                    content=content,
                )

                history = messages_service.list_messages(db, client_id, conversation_id)

                # role/content pairs for Responses API
                input_items: list[dict] = []
                if system_prompt.strip():
                    input_items.append({"role": "system", "content": system_prompt})

                for m in history:
                    if m.role not in ("user", "assistant", "system"):
                        continue
                    if m.role == "system":
                        continue
                    input_items.append({"role": m.role, "content": m.content})

                full_text = ""

                stream = client.responses.create(
                    model=model_name,
                    input=input_items,
                    stream=True,
                )

                for event in stream:
                    delta = _extract_delta(event)
                    if delta:
                        full_text += delta
                        await _safe_send(websocket, {"type": "assistant_delta", "delta": delta})

                assistant_msg = messages_service.create_message(
                    db=db,
                    client_id=client_id,
                    conversation_id=conversation_id,
                    role="assistant",
                    content=full_text.strip() or "(no output)",
                )

                await _safe_send(
                    websocket,
                    {
                        "type": "assistant_done",
                        "user_message": {
                            "id": user_msg.id,
                            "role": user_msg.role,
                            "content": user_msg.content,
                            "created_at": user_msg.created_at.isoformat(),
                        },
                        "assistant_message": {
                            "id": assistant_msg.id,
                            "role": assistant_msg.role,
                            "content": assistant_msg.content,
                            "created_at": assistant_msg.created_at.isoformat(),
                        },
                    },
                )

            except Exception as e:
                await _safe_send(websocket, {"type": "error", "message": f"LLM/DB error: {e}"})
            finally:
                db.close()
                await _safe_send(websocket, {"type": "status", "state": "idle"})

    except WebSocketDisconnect:
        return
