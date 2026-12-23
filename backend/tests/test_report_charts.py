from datetime import datetime
from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.pdfbase.pdfmetrics import stringWidth

from app.pdf_generator import _column_widths, generate_ai_analysis_pdf
from app.pdf_service import printable
from app.report_charts import _drawing, build_charts, chart_flowables, with_maxima
from app.routers import ai

SNAPSHOT = {"nome": "Griglia <prova>", "sezioni": [{"codice_sezione": "OT", "titolo_sezione": "Tempo", "domande": [
    {"codice": f"OT{i}", "opzioni": [{"punteggio": p} for p in range(6)]} for i in range(1, 3)]}]}


def analysis(value, standard=None):
    return {"domini": [{"codice": "OT", "etichetta": "Orientamento <temporale>", "punteggio_diretto": value,
                        "punteggio_standard": standard}]}


def test_direct_scores_use_the_maximum_of_the_scale():
    chart = build_charts([("odf", "2026-12-23", SNAPSHOT, analysis(2))])[0]
    assert chart["tipo"] == "diretto"
    assert chart["domini"] == [{"nome": "Orientamento <temporale>", "valore": 2, "max": 10, "precedente": None}]


def test_two_dates_compare_latest_with_previous():
    charts = build_charts([("odf", "2026-12-23", SNAPSHOT, analysis(7)),
                           ("odf", "2025-01-10", SNAPSHOT, analysis(4))])
    assert len(charts) == 1
    assert (charts[0]["data"], charts[0]["data_precedente"]) == ("2026-12-23", "2025-01-10")
    assert (charts[0]["domini"][0]["valore"], charts[0]["domini"][0]["precedente"]) == (7, 4)


def test_domain_without_a_certain_maximum_is_not_drawn():
    snapshot = {"nome": "Senza opzioni", "sezioni": [{"codice_sezione": "OT", "domande": [{"codice": "OT1"}]}]}
    assert build_charts([("x", None, snapshot, analysis(2))]) == []
    assert chart_flowables([], getSampleStyleSheet()) == []


def test_pdf_with_charts_escapes_names():
    charts = build_charts([("odf", "2026-12-23", SNAPSHOT, analysis(2)),
                           ("sm", "2026-12-23", {"nome": "San <Martín>"}, analysis(20, standard=5))])
    pdf = generate_ai_analysis_pdf({"nome": "Utente", "cognome": "Prova"}, "## Titolo\n\nTesto", charts,
                                   ["BOZZA", "Fonti: Griglia <prova>"])
    assert pdf.startswith(b"%PDF")


@pytest.mark.asyncio
async def test_pdf_route_draws_charts_for_reports_saved_without_them(monkeypatch):
    answers = [{"codice_domanda": "OT1", "punteggio": 3}, {"codice_domanda": "OT2", "punteggio": 4}]
    database = SimpleNamespace(
        ai_analyses=SimpleNamespace(find_one=AsyncMock(return_value={
            "id": "an_1", "id_paziente": "p1", "report": "Testo", "evaluations_used": ["ev1", "gone"]})),
        patients=SimpleNamespace(find_one=AsyncMock(return_value={"id": "p1", "nome": "Utente"})),
        evaluations=SimpleNamespace(find_one=AsyncMock(side_effect=[{
            "id_scala": "odf", "snapshot_scala": SNAPSHOT, "risposte": answers,
            "data_compilazione": datetime(2026, 12, 23)}, None])),
    )
    rendered = AsyncMock(return_value=b"%PDF")
    monkeypatch.setattr(ai, "database", database)
    monkeypatch.setattr(ai, "render_pdf", rendered)
    await ai.saved_analysis_pdf("an_1")
    _, _, report, charts, preamble = rendered.await_args.args
    assert report == "Testo"
    assert charts[0]["domini"][0]["valore"] == 7
    assert preamble[1] == "Fonti: Griglia <prova> del 23/12/2026; valutazione non più disponibile"


def test_ai_receives_the_real_maximum_of_yes_no_areas():
    # 10 domande sì/no: il massimo è 10, non 5 punti a domanda.
    snapshot = {"sezioni": [{"codice_sezione": "OT", "domande": [
        {"codice": f"OT{i}", "opzioni": [{"punteggio": 1}, {"punteggio": 0}]} for i in range(10)]}]}
    assert with_maxima(analysis(10), snapshot)["domini"][0]["punteggio_massimo"] == 10
    assert "punteggio_massimo" not in with_maxima(analysis(10, standard=9), snapshot)["domini"][0]


def test_characters_missing_from_the_pdf_font_are_replaced():
    assert printable("Self\u2011Sufficiency \u2265 3 \u2192 San Martín’s") == "Self-Sufficiency >= 3 -> San Martín’s"


def test_long_chart_names_wrap_instead_of_being_cut():
    name = "Attività relative alla vita nell'ambiente domestico e nella comunità"
    chart = {"tipo": "standard", "sostegno": True, "data_precedente": None,
             "domini": [{"nome": name, "valore": 10, "max": 20, "precedente": None}]}
    texts = [item.text for item in _drawing(chart).contents if hasattr(item, "text")]
    assert " ".join(texts[:-1]) == name


def test_table_columns_do_not_split_words():
    widths = _column_widths([["Dominio", "A", "B", "Cosa si osserva", "Livello"],
                             ["Autodeterminazione", "8", "12", "testo lungo " * 8, "Da sostenere"]], 482)
    assert widths[0] >= stringWidth("Autodeterminazione", "Helvetica", 10) + 12
    assert round(sum(widths)) == 482
