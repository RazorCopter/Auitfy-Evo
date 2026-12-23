"""Nothing that identifies the utente may reach the provider; names come back only inside Autify."""
import base64
import io
import json
import zipfile
from unittest.mock import AsyncMock, patch

import pytest
from fastapi import HTTPException

from app import anonymizer, job_worker
from app.ai.crypto import encrypt_secret
from app.ai.models import AIAttachment
from app.ai_context import text_hash
from app.anonymizer import AnonymizationUnavailable, Registry, leaks, mask, restore
from app.document_text import extract_text

REGISTRY = Registry("Mario", "Rossi", "1987-03-14", [("Luigi", "Verdi"), ("Anna", "Vita")], ["admin", "giulia.spadaro"])
REPORT = """RELAZIONE DI FINE ANNO - Sig. ROSSI Mario, nato a Ostuni il 14/03/1987, C.F. RSSMRA87C14G187X.
Residente in via Garibaldi 12, Fasano. Mario frequenta il Centro diurno "Il Girasole" dal 2019.
Marietto ha un buon rapporto con l'educatrice Giulia, con Teresa e con il compagno Cosimo. La mamma, la signora Angela,
riferisce al numero 333 1234567 (angela.bianchi@libero.it) che M.R. dorme bene. Con luigi verdi va in piscina.
La dott.ssa Greco segue la terapia. Angela Rossi, sorella, vive a Lecce. Qualità della vita: buona. SIS 98, San Martín 105."""


def masked(text, registry=REGISTRY, **options):
    result = mask([(text, True)], registry, **options)
    return result.texts[0], result


def test_report_loses_every_identifier_and_comes_back_whole():
    text, result = masked(REPORT)
    for secret in ("Rossi", "ROSSI", "Mario", "Marietto", "M.R.", "Ostuni", "1987", "RSSMRA", "Garibaldi", "Fasano", "Girasole",
                   "Giulia", "Teresa", "Cosimo", "Angela", "333", "libero.it", "luigi", "verdi", "Greco", "Lecce"):
        assert secret not in text, secret
    for useful in ("dal 2019", "Qualità della vita: buona", "SIS 98", "San Martín 105", "piscina"):
        assert useful in text
    assert not leaks([text], REGISTRY)
    back, unresolved = restore(text, result.table)
    assert unresolved == []
    assert "Sig. Mario Rossi, nato a Ostuni il 14/03/1987" in back
    assert "Angela Rossi, sorella, vive a Lecce" in back  # a relative is not the utente


@pytest.mark.parametrize("text", [
    "mario rossi arriva", "MARIO ROSSI arriva", "Rossi, Mario arriva", "mario.rossi arriva", "Ma\u00adrio Ros-\nsi arriva", "Mario\nRossi arriva"])
def test_utente_name_in_any_spelling(text):
    out, _ = masked(text)
    assert "ario" not in out and "ossi" not in out


@pytest.mark.parametrize("nome,cognome,text", [
    ("Nicolò", "D'Amico", "Nicolo' D’Amico e NICOLÒ sono la stessa persona, d'amico"),
    ("Maria Grazia", "De Luca", "Maria Grazia De Luca, detta Grazia, e la famiglia De Luca")])
def test_accents_apostrophes_and_compound_names(nome, cognome, text):
    out, _ = masked(text, Registry(nome, cognome))
    assert not any(part in out.lower() for part in ("nicol", "amico", "grazia", "luca"))


def test_identical_values_share_a_code_and_codes_in_the_source_are_neutral():
    text, result = masked("La mamma Angela saluta. Poi Angela esce. Nel testo c'era [PERSONA_9].")
    assert text.count("[PERSONA_1]") == 2 and "[PERSONA_9]" not in text
    assert restore(text, result.table)[0].endswith("c'era [PERSONA_9].")


def test_operator_can_add_and_keep_but_never_expose_the_utente():
    text, _ = masked("Suona la fisarmonica a Lecce con Mario.", extra=["fisarmonica"], keep=["Lecce", "Mario"])
    assert "fisarmonica" not in text and "Lecce" in text and "Mario" not in text


def test_birth_date_cannot_be_kept():
    text, _ = masked("Nato il 14/3/87. Colloquio del 02/05/2025.", keep=["14/3/87", "02/05/2025"])
    assert "14/3/87" not in text and "02/05/2025" in text


def test_leak_check_catches_what_the_rules_miss():
    assert leaks(["Il signor M a r i o  R o s s i"], REGISTRY)
    assert leaks(["codice RSSMRA87C14G187X"], REGISTRY)
    assert not leaks(["Il signor [UTENTE_1]"], REGISTRY)


def test_restore_tolerates_small_changes_and_reports_unknown_codes():
    table = {"[UTENTE_1]": "Mario Rossi", "[PERSONA_1]": "Giulia"}
    text, unresolved = restore(r"**[utente_1]**, \[PERSONA\_1\], PERSONA_1, la persona 1, [LUOGO_7]", table)
    assert text == "**Mario Rossi**, Giulia, Giulia, la persona 1, [LUOGO_7]"
    assert unresolved == ["[LUOGO_7]"]


def test_failure_of_the_model_never_lets_text_through(monkeypatch):
    def broken():
        raise AnonymizationUnavailable("x")
    monkeypatch.setattr(anonymizer, "_analyzer", broken)
    with pytest.raises(AnonymizationUnavailable):
        masked("Testo qualsiasi")


def attachment(raw, extension):
    return AIAttachment(filename=f"x.{extension}", extension=extension, data_base64=base64.b64encode(raw).decode())


def docx(parts):
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w") as archive:
        for name, body in parts.items():
            archive.writestr(name, body)
    return buffer.getvalue()


W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"'


def test_word_text_includes_headers_and_split_runs():
    raw = docx({
        "word/document.xml": f"<w:document {W}><w:body><w:p><w:r><w:t>Mar</w:t></w:r><w:r><w:t>io Rossi</w:t></w:r></w:p></w:body></w:document>",
        "word/header1.xml": f"<w:hdr {W}><w:p><w:r><w:t>Ospite: Rossi</w:t></w:r></w:p></w:hdr>",
        "word/media/image1.png": b"x"})
    text, warnings = extract_text(attachment(raw, "docx"))
    assert "Mario Rossi" in text and "Ospite: Rossi" in text
    assert "immagini" in warnings[0]


def test_word_with_entities_is_refused():
    raw = docx({"word/document.xml": f'<!DOCTYPE a [<!ENTITY b "c">]><w:document {W}/>'})
    with pytest.raises(HTTPException) as error:
        extract_text(attachment(raw, "docx"))
    assert error.value.status_code == 422


def test_pdf_text_and_scanned_pdf():
    from reportlab.pdfgen import canvas

    def pdf(*pages):
        buffer = io.BytesIO()
        document = canvas.Canvas(buffer)
        for page in pages:
            document.drawString(50, 700, page)
            document.showPage()
        document.save()
        return attachment(buffer.getvalue(), "pdf")

    text, warnings = extract_text(pdf("Relazione di fine anno di Mario Rossi", ""))
    assert "Mario Rossi" in text and "scansioni" in warnings[0] and "2" in warnings[0]
    with pytest.raises(HTTPException) as error:
        extract_text(pdf(""))
    assert "scansioni" in error.value.detail


def test_photos_are_not_accepted():
    with pytest.raises(ValueError):
        attachment(b"\x89PNG", "png")


def _job(**changes):
    prompt, system = "Relazione su [UTENTE_1]", "Sistema"
    return {"id": "job_1", "username": "admin", "owner_token_version": 1, "id_paziente": "pat_1", "lease_token": "t",
            "user_prompt": prompt, "system_prompt": system,
            "token_table_encrypted": encrypt_secret(json.dumps({"[UTENTE_1]": "Mario Rossi"})),
            "provenance": {"status": "canonical", "input_hash": text_hash(prompt), "system_prompt_hash": text_hash(system),
                           "anonymization": {"engine": "test"}}, **changes}


async def _process(job, answer="[UTENTE_1] ha fatto progressi. [LUOGO_4]"):
    from app.ai.models import AISettingsStored
    adapter = AsyncMock()
    adapter.generate.return_value = (answer, {})
    with patch("app.job_worker.db") as database, patch("app.job_worker.get_ai_adapter", return_value=adapter), \
         patch("app.job_worker.publish", new_callable=AsyncMock) as publish, \
         patch("app.routers.settings.get_or_migrate_ai_settings", AsyncMock(return_value=AISettingsStored())):
        database.users.find_one = AsyncMock(return_value={"ai_enabled": True, "token_version": 1, "role": "admin"})
        database.patients.find_one = AsyncMock(return_value={"id": "pat_1"})
        database.ai_jobs.update_one = AsyncMock()
        await job_worker.process(job)
    return adapter, publish


@pytest.mark.asyncio
async def test_worker_sends_codes_and_saves_names():
    job = _job()
    adapter, publish = await _process(job)
    assert "Mario" not in json.dumps(adapter.generate.await_args.kwargs)
    assert "attachment" not in adapter.generate.await_args.kwargs
    assert publish.await_args.kwargs["report"] == "Mario Rossi ha fatto progressi. [LUOGO_4]"
    assert job["provenance"]["unresolved_codes"] == ["[LUOGO_4]"]


@pytest.mark.asyncio
async def test_progress_failure_does_not_lose_the_report():
    with patch("app.job_worker.db") as database:
        database.ai_jobs.update_one = AsyncMock(side_effect=RuntimeError("synthetic outage"))
        await job_worker.mark_received(_job())
        assert await job_worker.usual_seconds("gemini", "synthetic") is None


@pytest.mark.asyncio
@pytest.mark.parametrize("changes", [
    {"attachment": {"data_base64": "eA=="}}, {"token_table_encrypted": None}, {"token_table_encrypted": "enc:v2:0:x"}])
async def test_worker_refuses_jobs_that_were_not_anonymised(changes):
    adapter, publish = await _process(_job(**changes))
    adapter.generate.assert_not_awaited()
    assert publish.await_args.kwargs["error"]
