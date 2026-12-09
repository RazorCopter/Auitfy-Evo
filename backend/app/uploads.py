from contextlib import asynccontextmanager

from fastapi import HTTPException, Request
from starlette.datastructures import UploadFile
from starlette.formparsers import MultiPartException


UPLOAD_OPENAPI = {"requestBody": {"required": True, "content": {
    "multipart/form-data": {"schema": {"type": "object", "required": ["file"],
                                      "properties": {"file": {"type": "string", "format": "binary"}}}},
}}}


@asynccontextmanager
async def upload_file(request: Request, file_limit: int):
    """Parse only after authorization, with an envelope cap for streamed bodies."""
    if request.headers.get("content-type", "").split(";", 1)[0].strip().lower() != "multipart/form-data":
        raise HTTPException(415, "Caricamento multipart richiesto")

    max_bytes = file_limit + 64 * 1024
    content_length = request.headers.get("content-length")
    if content_length and content_length.isdecimal() and int(content_length) > max_bytes:
        raise HTTPException(413, "Caricamento troppo grande")

    total = 0
    overflow = False

    async def receive():
        nonlocal total, overflow
        message = await request.receive()
        total += len(message.get("body", b""))
        if total > max_bytes:
            overflow = True
            raise MultiPartException("Caricamento troppo grande")
        return message

    bounded_request = Request(request.scope, receive)
    try:
        async with bounded_request.form(max_files=1, max_fields=0, max_part_size=8192) as form:
            file = form.get("file")
            if not isinstance(file, UploadFile):
                raise HTTPException(422, "File mancante")
            yield file
    except HTTPException as error:
        if overflow:
            raise HTTPException(413, "Caricamento troppo grande") from error
        raise
