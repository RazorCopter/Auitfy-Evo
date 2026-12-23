"""Local text extraction for AI attachments. The original file never leaves Autify."""
import base64
import io
import re
import zipfile
from xml.etree import ElementTree

from fastapi import HTTPException

MAX_TEXT_CHARS = 200_000
MAX_PDF_PAGES = 200
MAX_DOCX_XML_BYTES = 30 * 1024 * 1024
MIN_PAGE_CHARS = 20
_WORD = "{http://schemas.openxmlformats.org/wordprocessingml/2006/main}"
_DOCX_PARTS = re.compile(r"^word/(document|header\d*|footer\d*|footnotes|endnotes|comments)\.xml$")
UNREADABLE = "Impossibile leggere il documento: verificare che non sia danneggiato o protetto da password"


def _pdf(raw):
    from pypdf import PdfReader
    reader = PdfReader(io.BytesIO(raw))
    if reader.is_encrypted and not reader.decrypt(""):
        raise HTTPException(422, "Il PDF è protetto da password")
    if len(reader.pages) > MAX_PDF_PAGES:
        raise HTTPException(413, f"Il PDF supera {MAX_PDF_PAGES} pagine")
    pages, empty, total = [], [], 0
    for number, page in enumerate(reader.pages, 1):
        text = page.extract_text() or ""
        if len(text.strip()) < MIN_PAGE_CHARS:
            empty.append(number)
        total += len(text)
        if total > MAX_TEXT_CHARS:
            break
        pages.append(text)
    warnings = []
    if empty:
        warnings.append("Pagine senza testo leggibile (foto o scansioni), non inviate: " + ", ".join(map(str, empty)))
    return "\n\n".join(pages) if total <= MAX_TEXT_CHARS else "x" * (total), warnings


def _docx(raw):
    paragraphs, warnings = [], []
    with zipfile.ZipFile(io.BytesIO(raw)) as archive:
        parts = [item for item in archive.infolist() if _DOCX_PARTS.match(item.filename)]
        if not any(item.filename == "word/document.xml" for item in parts):
            raise HTTPException(422, UNREADABLE)
        if sum(item.file_size for item in parts) > MAX_DOCX_XML_BYTES:
            raise HTTPException(413, "Documento Word troppo grande")
        if any(item.filename.startswith("word/media/") for item in archive.infolist()):
            warnings.append("Le immagini contenute nel documento non vengono inviate")
        for item in sorted(parts, key=lambda part: part.filename != "word/document.xml"):
            data = archive.read(item)
            if b"<!DOCTYPE" in data or b"<!ENTITY" in data:
                raise HTTPException(422, UNREADABLE)
            for paragraph in ElementTree.fromstring(data).iter(_WORD + "p"):
                pieces = []
                for node in paragraph.iter():
                    if node.tag == _WORD + "t":
                        pieces.append(node.text or "")
                    elif node.tag in (_WORD + "tab", _WORD + "br", _WORD + "cr"):
                        pieces.append(" ")
                paragraphs.append("".join(pieces))
    return "\n".join(paragraphs), warnings


def _plain(raw):
    for encoding in ("utf-8-sig", "cp1252"):
        try:
            return raw.decode(encoding), []
        except UnicodeDecodeError:
            continue
    return raw.decode("latin-1"), []


def extract_text(attachment):
    """Return (text, warnings). Photos and scans are refused: they cannot be masked reliably."""
    raw = base64.b64decode(attachment.data_base64, validate=True)
    extension = (attachment.extension or (attachment.filename or "").rsplit(".", 1)[-1]).lower()
    try:
        if raw.startswith(b"%PDF"):
            text, warnings = _pdf(raw)
        elif extension == "docx" and raw.startswith(b"PK"):
            text, warnings = _docx(raw)
        elif extension in ("txt", "csv") and b"\x00" not in raw[:4096]:
            text, warnings = _plain(raw)
        else:
            raise HTTPException(422, "Formato non utilizzabile: allegare un PDF con testo, un documento Word .docx, TXT o CSV")
    except HTTPException:
        raise
    except Exception as error:
        raise HTTPException(422, UNREADABLE) from error
    if len(text) > MAX_TEXT_CHARS:
        raise HTTPException(413, "Il documento contiene troppo testo: allegare solo le parti necessarie")
    if not text.strip():
        raise HTTPException(422, "Il documento non contiene testo leggibile. Foto e scansioni non si possono "
                                 "anonimizzare in modo affidabile: copiare il testo nelle note o in un file Word")
    return text, warnings
