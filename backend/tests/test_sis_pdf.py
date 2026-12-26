import io
import json
from pathlib import Path

from pypdf import PdfReader

from app.analytics import compute_psychometric_analysis
from app.pdf_generator import generate_evaluation_pdf

SCALE = json.loads((Path(__file__).resolve().parents[2] / "scale/Scala_SIS.json").read_text(encoding="utf-8"))["scala"]
SCALE = {**SCALE, "id": "sis", "nome": SCALE["info"]["nome"]}


def test_section_2_uses_the_official_texts():
    low, high = {"F": 1, "D": 1, "T": 1}, {"F": 3, "D": 4, "T": 4}
    answers = [{"codice_domanda": q["id"], "punteggio": low} for s in SCALE["sottoscale"] for q in s["domande"]]
    answers += [{"codice_domanda": f"P{i}", "punteggio": high if i > 4 else low} for i in range(1, 9)]
    answers += [{"codice_domanda": f"M{i}", "punteggio": 0} for i in range(1, 17)]
    answers += [{"codice_domanda": f"BC{i}", "punteggio": 0} for i in range(1, 14)]
    analysis = compute_psychometric_analysis(risposte=answers, scale_doc=SCALE)
    assert [item["id"] for item in analysis["sezione_2_top4"]] == ["P5", "P6", "P7", "P8"]

    pdf = generate_evaluation_pdf({"risposte": answers}, {"nome": "Utente", "cognome": "Prova"}, SCALE, [], analysis)
    text = " ".join(" ".join(page.extract_text() for page in PdfReader(io.BytesIO(pdf)).pages).split())
    section = text[text.index("Sezione 2:"):text.index("Sezione 3:")]
    for code, expected in (
        ("P5", "Appartenere e partecipare a organizzazioni di autotutela o sostegno"),
        ("P6", "Ottenere servizi di tutela legale"),
        ("P7", "Fare scelte e prendere decisioni"),
        ("P8", "Tutelare gli altri"),
    ):
        assert f"{code} {expected}" in section
