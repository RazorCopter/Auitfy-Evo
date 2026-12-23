"""Valori verificati sui manuali San Martín e sul modulo SIS."""
import json
from pathlib import Path

import pytest
from fastapi import HTTPException

from app.analytics import (
    _build_domain_analyses,
    SIS_DOMAIN_RANGES,
    SIS_INDEX_TABLE,
    _calcola_alert_sezione3,
    build_domain_map,
    _lookup_indice_sis,
    _lookup_sis_standard_percentile,
    calcola_punteggi_sis,
    compute_pos_totals,
    compute_psychometric_analysis,
    tab_qv,
)
from app.evaluation_contract import (
    SIS_ITEM_LIMITS,
    question_contract,
    require_answers,
    require_new_answers,
)
from app.models import DOMINI_POS

ROOT = Path(__file__).resolve().parents[2]
SAN_MARTIN_FILES = ("backend/app/ScalaSanMartin.json", "scale/Scala San Martin.json")
SIS_MAXIMA = {"A": 92, "B": 91, "C": 104, "D": 87, "E": 94, "F": 93}


def load(path):
    return json.loads((ROOT / path).read_text(encoding="utf-8-sig"))["scala"]


@pytest.fixture
def sis():
    return load("scale/Scala_SIS.json")


def sis_answers(scale, value=None):
    """Risposte complete: ogni F/D/T al massimo del modulo, o al valore indicato."""
    answers = []
    for ident, (_, tridimensional) in question_contract(scale)[1].items():
        if tridimensional:
            limits = SIS_ITEM_LIMITS.get(ident, {})
            score = {d: limits.get(d, 4) if value is None else value for d in "FDT"}
        else:
            score = 0
        answers.append({"codice_domanda": ident, "punteggio": score})
    return answers


@pytest.mark.parametrize("path", SAN_MARTIN_FILES)
def test_san_martin_index_table_matches_manual_and_json(path):
    table = load(path)["scoring_tables"]["tabella_B_indice_qdv"]["conversione"]
    assert {int(k): (v["indice"], v["perc"]) for k, v in table.items()} == tab_qv
    assert (min(tab_qv), max(tab_qv)) == (16, 122)
    assert tab_qv[16] == (52, "<1") and tab_qv[80] == (100, 50) and tab_qv[122] == (132, 98)


def san_martin_analysis(monkeypatch, total):
    monkeypatch.setattr("app.analytics.incomplete_analysis", lambda *_: None)
    monkeypatch.setattr("app.analytics.validate_answers", lambda answers, _: answers)
    monkeypatch.setattr("app.analytics._build_domain_analyses", lambda **_: ([], total))
    return compute_psychometric_analysis([], load(SAN_MARTIN_FILES[0]) | {"id": "sanmartin"})


def test_san_martin_below_manual_table_has_no_invented_index(monkeypatch):
    result = san_martin_analysis(monkeypatch, 15)
    assert result["indice_qv"] is None
    assert result["percentile"] == "<1"
    assert result["fascia_qv"] == "Molto Basso"
    assert "inferiore a 52" in result["avviso_punteggi"]

    result = san_martin_analysis(monkeypatch, 16)
    assert result["indice_qv"] == 52
    assert result["avviso_punteggi"] is None


def test_san_martin_extreme_domain_percentiles():
    table = load(SAN_MARTIN_FILES[0])["scoring_tables"]["tabella_A_conversione_punteggi_diretti_standard"]
    domains, _ = _build_domain_analyses(
        direct_scores=[{"codice": "AU", "etichetta": "", "punteggio_totale": raw, "num_domande": 12}
                       for raw in (12, 13, 15, 32)], table_a=table)
    assert [(d["punteggio_standard"], d["percentile_dominio"]) for d in domains] == [
        (1, "<1"), (2, "<1"), (3, 1), (10, 50)]


def test_sis_maximum_answers_reach_official_domain_maxima(sis):
    answers = require_new_answers(sis_answers(sis), sis)
    result = calcola_punteggi_sis(answers, sis)
    assert {d["codice"]: d["punteggio_grezzo"] for d in result["domini"]} == SIS_MAXIMA
    assert {s["codice"]: s["punteggio_grezzo_max"] for s in sis["sottoscale"]} == SIS_MAXIMA
    assert result["avviso_punteggi"] is None
    assert (result["somma_punteggi_standard"], result["indice_sis"], result["percentile"]) == (97, 143, ">99")


def test_sis_new_answers_over_limit_are_refused_but_saved_ones_stay_readable(sis):
    answers = sis_answers(sis, value=4)
    next(a for a in answers if a["codice_domanda"] == "A3")["punteggio"]["F"] = 3
    with pytest.raises(HTTPException) as caught:
        require_new_answers(answers, sis)
    assert caught.value.status_code == 422
    assert "D7, frequenza massimo 2" in caught.value.detail

    assert len(require_answers(answers, sis)) == 86
    result = calcola_punteggi_sis(answers, sis)
    assert result["indice_sis"] is not None
    assert "D7, frequenza massimo 2" in result["avviso_punteggi"]


@pytest.mark.parametrize("raw, expected", [
    # Norme pubblicate: Stato di Washington, WAC 388-828-4420.
    ((29, 29, 29, 29, 29, 29), (7, 6, 7, 7, 7, 8)),
    ((50, 50, 50, 50, 50, 50), (10, 9, 9, 9, 10, 10)),
    # Caso pubblicato dal Michigan (2014): somma 47, indice 85, 16° percentile.
    ((29, 39, 49, 41, 31, 40), (7, 7, 9, 8, 7, 9)),
])
def test_sis_standard_scores_match_published_norms(raw, expected):
    assert tuple(_lookup_sis_standard_percentile(r, d)[0] for d, r in zip("ABCDEF", raw)) == expected


def test_sis_index_matches_published_norms():
    assert _lookup_indice_sis(47) == (85, 16)
    assert _lookup_indice_sis(60) == (100, 50)
    assert _lookup_indice_sis(6) == (38, "<1")
    assert _lookup_indice_sis(97) == (143, ">99")


def test_sis_tables_cover_every_score_without_gaps():
    for domain, maximum in SIS_MAXIMA.items():
        scores = sorted(r for low, high, *_ in SIS_DOMAIN_RANGES[domain] for r in range(low, high + 1))
        assert scores == list(range(maximum + 1))
    assert sorted(row[0] for row in SIS_INDEX_TABLE) == list(range(6, 98))


@pytest.mark.parametrize("path", ["backend/app/ScalaSIS.json", "scale/Scala_SIS.json"])
def test_sis_json_tables_match_code(path):
    tables = load(path)["tabelle_conversione"]
    for domain, rows in SIS_DOMAIN_RANGES.items():
        assert tables["grezzo_a_standard_percentile"][domain] == {
            (str(a) if a == b else f"{a}-{b}"): {"std": std, "perc": perc} for a, b, std, perc in rows}
    assert [(r["somma_min"], r["somma_max"], r["indice"], r["perc"])
            for r in tables["somma_standard_a_indice_sis"]["conversioni"]] == SIS_INDEX_TABLE


def test_sis_section_3_total_sums_values():
    result = _calcola_alert_sezione3({"M1": 1, "M2": 2, "M3": 0})
    assert (result["count_parziale"], result["count_estensivo"], result["totale"]) == (1, 1, 3)
    assert result["alert"] is True


@pytest.fixture
def pos():
    source = load("backend/app/Scala_POS.json")
    return {"id": "pos", "nome": source["nome"], "sezioni": [
        {"codice_sezione": d["codice"], "titolo_sezione": d["nome"], "domande": [
            {"id_domanda": q["codice"], "codice": q["codice"], "testo_domanda": q["testo"],
             "opzioni": [{"punteggio": o["punteggio"], "testo_risposta": o["etichetta"]} for o in q["opzioni"]]}
            for q in d["domande"]]}
        for d in source["domini"]]}


def pos_answers(scale, value):
    return [{"codice_domanda": q["codice"], "punteggio": value(s["codice_sezione"])}
            for s in scale["sezioni"] for q in s["domande"]]


def test_pos_structure_and_reversed_item(pos):
    assert [len(s["domande"]) for s in pos["sezioni"]] == [6] * 8
    options = {q["codice"]: [(o["punteggio"], o["testo_risposta"]) for o in q["opzioni"]]
               for s in pos["sezioni"] for q in s["domande"]}
    assert all([p for p, _ in o] == [3, 2, 1] for o in options.values())
    # Modulo ufficiale: preoccuparsi raramente vale 3.
    assert options["BF-5"] == [(3, "Raramente"), (2, "A volte"), (1, "Regolarmente")]
    assert options["BF-3"][0] == (3, "Spesso") and options["BF-4"][0] == (3, "Buono")


def test_pos_factors_and_total_follow_manual(pos):
    points = {"SP": 3, "AD": 2, "RI": 1, "IS": 2, "D": 3, "BE": 1, "BF": 2, "BM": 3}
    result = compute_psychometric_analysis(pos_answers(pos, points.get), pos)
    assert {d["codice"]: d["punteggio_diretto"] for d in result["domini"]} == {k: 6 * v for k, v in points.items()}
    totals = result["totali_pos"]
    assert [(f["nome"], f["punteggio"], f["minimo"], f["massimo"]) for f in totals["fattori"]] == [
        ("Indipendenza", 30, 12, 36), ("Partecipazione Sociale", 36, 18, 54), ("Benessere", 36, 18, 54)]
    assert totals["punteggio"] == 102
    assert result["indice_qv"] is None and result["percentile"] is None


@pytest.mark.parametrize("value, total", [(1, 48), (3, 144)])
def test_pos_total_range(pos, value, total):
    assert compute_psychometric_analysis(pos_answers(pos, lambda _: value), pos)["totali_pos"]["punteggio"] == total


def test_pos_domain_names_match_scale(pos):
    assert build_domain_map(pos) == DOMINI_POS


def test_pos_totals_not_added_to_other_scales():
    assert compute_pos_totals([{"codice": "SP", "num_domande": 6, "punteggio_totale": 6}]) is None
