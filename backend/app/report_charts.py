"""Grafici dei punteggi nel PDF della relazione IA.

I numeri arrivano dall'analisi calcolata da Autify, mai dal testo scritto dall'IA.
"""
from reportlab.graphics.shapes import Drawing, Line, Rect, String
from reportlab.lib.colors import HexColor
from reportlab.lib.units import cm
from reportlab.lib.utils import simpleSplit
from reportlab.platypus import KeepTogether, Paragraph, Spacer

from .evaluation_contract import question_contract
from .pdf_service import printable, xml_text

_BAR = HexColor("#4F7CAC")
_ATTENTION = HexColor("#E07A2F")
_PREVIOUS = HexColor("#C5CCD6")
_TRACK = HexColor("#EEF1F6")
_TEXT = HexColor("#2D3748")
_MUTED = HexColor("#718096")


def _direct_maxima(snapshot):
    """Punteggio massimo di ogni dominio, dalle opzioni delle domande; assente se non certo."""
    try:
        _, questions = question_contract(snapshot)
    except (ValueError, TypeError, KeyError, AttributeError):
        return {}
    maxima = {}
    for section in snapshot.get("sezioni") or []:
        code = str(section.get("codice_sezione") or "").upper()
        total, known = 0, bool(section.get("domande"))
        for question in section.get("domande") or []:
            options = question.get("opzioni") or []
            points = [o.get("punteggio") for o in options if isinstance(o, dict)]
            if not points or not all(type(p) is int and p >= 0 for p in points):
                known = False
                break
            total += max(points)
        if code and known and total > 0:
            maxima[code] = total
    return maxima


def with_maxima(analysis, snapshot):
    """Aggiunge il massimo ai punteggi senza norma: senza, l'IA lo indovina e può ribaltare la lettura."""
    maxima = _direct_maxima(snapshot)
    domains = []
    for d in analysis.get("domini") or []:
        top = maxima.get(str(d.get("codice", "")).upper())
        if top and d.get("punteggio_standard") is None:
            d = {**d, "punteggio_massimo": top}
        domains.append(d)
    return {**analysis, "domini": domains}


def _summary(analysis):
    if analysis.get("indice_sis") is not None:
        text = f"Indice SIS {analysis['indice_sis']}, percentile {analysis.get('percentile')}"
        level = analysis.get("classificazione_intensita")
        return text + (f", {level}" if level else "")
    if analysis.get("indice_qv") is not None:
        return f"Indice Qualità della Vita {analysis['indice_qv']}, percentile {analysis.get('percentile')}"
    totals = analysis.get("totali_pos") or {}
    if isinstance(totals, dict) and totals.get("totale") is not None:
        return f"Totale {totals['totale']} su 144"
    return ""


def _scores(snapshot, analysis):
    """(tipo, {codice: (nome, valore, massimo)}) per i domini disegnabili."""
    domains = analysis.get("domini") or []
    if any(d.get("punteggio_standard") is not None for d in domains):
        return "standard", {d["codice"]: (d.get("etichetta") or d["codice"], d["punteggio_standard"], 20)
                            for d in domains if d.get("punteggio_standard") is not None}
    maxima = _direct_maxima(snapshot)
    scores = {}
    for d in domains:
        value, top = d.get("punteggio_diretto"), maxima.get(str(d.get("codice", "")).upper())
        if value is not None and top:
            scores[d["codice"]] = (d.get("etichetta") or d["codice"], value, top)
    return "diretto", scores


def build_charts(evaluations):
    """evaluations: (id_scala, data ISO o None, snapshot, analisi). Un grafico per scala.

    Con più date della stessa scala si confronta l'ultima con la precedente.
    """
    by_scale = {}
    for scale_id, date, snapshot, analysis in evaluations:
        by_scale.setdefault(scale_id, []).append((date or "", snapshot, analysis))
    charts = []
    for items in by_scale.values():
        items.sort(key=lambda item: item[0])
        date, snapshot, analysis = items[-1]
        kind, scores = _scores(snapshot, analysis)
        if not scores:
            continue
        earlier = [item for item in items[:-1] if item[0] < date]
        previous_date, previous = None, {}
        if earlier:
            previous_date, old_snapshot, old_analysis = earlier[-1]
            old_kind, previous = _scores(old_snapshot, old_analysis)
            if old_kind != kind:
                previous_date, previous = None, {}
        domains = []
        for code, (name, value, top) in scores.items():
            old = previous.get(code)
            domains.append({"nome": str(name), "valore": value, "max": top,
                            # Si confrontano solo punteggi sulla stessa scala di misura.
                            "precedente": old[1] if old and old[2] == top else None})
        charts.append({"scala": str(snapshot.get("nome") or analysis.get("scala_nome") or "Scala"),
                       "tipo": kind, "sostegno": "indice_sis" in analysis,
                       "data": date or None, "data_precedente": previous_date,
                       "riepilogo": _summary(analysis), "domini": domains})
    return charts


def _date(value):
    parts = str(value or "").split("-")
    return "/".join(reversed(parts)) if len(parts) == 3 else ""


def _explanation(chart):
    if chart["tipo"] == "diretto":
        text = "Punti raggiunti sul massimo di ogni area. Non è un confronto con una media."
    elif chart["sostegno"]:
        text = ("Punteggi standard, media 10 (linea tratteggiata). Più alto = più sostegno necessario; "
                "in arancione da 13 in su.")
    else:
        text = ("Punteggi standard, media 10 (linea tratteggiata). Più alto = meglio; "
                "in arancione da 7 in giù.")
    if chart.get("data_precedente"):
        text += f" Barra grigia: rilevazione del {_date(chart['data_precedente'])}."
    return text


def _drawing(chart):
    width, label_width, value_width = 17 * cm, 6.2 * cm, 2.6 * cm
    track = width - label_width - value_width
    compare = bool(chart.get("data_precedente"))
    domains = chart["domini"]
    # Nomi lunghi su più righe, mai troncati.
    names = [simpleSplit(printable(d["nome"]), "Helvetica", 8.5, label_width - 8) or [""] for d in domains]
    rows = [max(25 if compare else 18, 10 * len(lines) + 8) for lines in names]
    height = sum(rows) + 4
    drawing = Drawing(width, height)
    top = height - 2
    for domain, lines, row in zip(domains, names, rows):
        value, maximum, old = domain["valore"], domain["max"], domain.get("precedente")
        length = track * max(0, min(value, maximum)) / maximum
        standard = chart["tipo"] == "standard"
        attention = standard and (value >= 13 if chart["sostegno"] else value <= 7)
        for number, line in enumerate(lines):
            drawing.add(String(label_width - 8, top - 12 - 10 * number, line, fontName="Helvetica",
                               fontSize=8.5, fillColor=_TEXT, textAnchor="end"))
        drawing.add(Rect(label_width, top - 15, track, 11, fillColor=_TRACK, strokeColor=None))
        drawing.add(Rect(label_width, top - 15, length, 11, strokeColor=None,
                         fillColor=_ATTENTION if attention else _BAR))
        text = str(value) if standard else f"{value} su {maximum}"
        if old is not None:
            drawing.add(Rect(label_width, top - 22, track * max(0, min(old, maximum)) / maximum, 5,
                             fillColor=_PREVIOUS, strokeColor=None))
            text += f"  (prima {old})"
        drawing.add(String(label_width + track + 6, top - 12, text, fontName="Helvetica-Bold",
                           fontSize=8.5, fillColor=_TEXT))
        top -= row
    if chart["tipo"] == "standard":
        mean = label_width + track / 2
        drawing.add(Line(mean, 0, mean, height, strokeColor=_MUTED, strokeWidth=0.8,
                         strokeDashArray=[3, 3]))
    return drawing


def chart_flowables(charts, styles):
    """Sezione "Punteggi in grafici"; vuota se non c'è nulla da disegnare."""
    if not charts:
        return []
    flowables = []
    for index, chart in enumerate(charts):
        date = _date(chart.get("data"))
        title = xml_text(chart["scala"]) + (f" · {date}" if date else "")
        block = [Paragraph("Punteggi in grafici", styles["Heading2"])] if index == 0 else []
        block.append(Paragraph(title, styles["Heading3"]))
        if chart.get("riepilogo"):
            block.append(Paragraph(f"<b>{xml_text(chart['riepilogo'])}</b>", styles["Normal"]))
        block.append(Paragraph(f'<font size="8" color="#718096">{xml_text(_explanation(chart))}</font>',
                               styles["Normal"]))
        block += [Spacer(1, 4), _drawing(chart), Spacer(1, 8)]
        flowables.append(KeepTogether(block))
    return flowables
