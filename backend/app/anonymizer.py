"""Reversible masking of the free text sent to the AI provider.

Order matters: names Autify already knows, then structured patterns, then Presidio with a
local Italian model for whatever is left. The token table never leaves Autify. Detection is
best effort, which is why the operator always sees the masked text before it is sent.
"""
import re
import threading
import unicodedata
from dataclasses import dataclass, field

ENGINE = "presidio-2.2.366/it_core_news_md-3.8.0"
UTENTE, PERSONA, LUOGO, ENTE = "UTENTE", "PERSONA", "LUOGO", "ENTE"
DATA, CONTATTO, INDIRIZZO, CODICE, ALTRO = "DATA", "CONTATTO", "INDIRIZZO", "CODICE", "ALTRO"
LABELS = (UTENTE, PERSONA, LUOGO, ENTE, DATA, CONTATTO, INDIRIZZO, CODICE, ALTRO)

_WORDS = re.compile(r"[^\W\d_]+")
_PARTICLES = {"de", "di", "del", "della", "dello", "dei", "degli", "delle", "da", "dal", "dalla", "la", "lo", "le", "li", "d", "e"}
_GENERIC_ACCOUNTS = {"admin", "administrator", "amministratore", "operatore", "educatore", "educatrice", "viewer", "utente", "autify", "test"}
# Words of the trade that a language model mistakes for names.
_DOMAIN = set("""autismo autistico spettro asperger down rett williams angelman adhd dsa icf pei pai qdv caa pecs teacch aba
pos sis sabs ogva oso asl oss usl utente utenti ospite ospiti educatore educatrice relazione relazioni anno anni valutazione
progetto obiettivi obiettivo sig signor signora dott dottor dottoressa premessa conclusioni osservazioni autonomia autonomie
comunicazione comportamento famiglia centro diurno italia europa supporto sostegno laboratorio scala persona persone nome
cognome data luogo nato nata residente residenza oggetto firma supports intensity scale benessere fisico emotivo materiale
diritti inclusione sociale autodeterminazione sviluppo personale interpersonali attivita quotidiana tel telefono cell cellulare mail email cartella usa""".split())
# Common first names: the small language model misses some of them.
_FIRST_NAMES = set("""adele adriana adriano agata agnese agostino alberto aldo alessandra alessandro alessia alessio alfio
alfonso alfredo alice amalia amelia andrea angela angelica angelo anita anna annalisa annamaria annarita antonella antonia
antonietta antonino antonio arianna armando arturo asia assunta aurora barbara beatrice benedetta benedetto benito bianca
biagio bruna bruno camilla carla carlo carmela carmelo carmine carolina caterina cecilia cesare chiara cinzia ciro clara
claudia claudio concetta corrado cosima cosimo costantino cristian cristiana cristiano cristina damiano daniela daniele dario
davide debora deborah denise desiree diego dina domenica domenico donatella donato edoardo egidio elena eleonora elia eliana
elisa elisabetta emanuela emanuele emilia emiliano emilio emma enrica enrico enza enzo erica erika ernesto ester eugenia
eugenio eva fabiana fabio fabiola fabrizio fatima federica federico felice ferdinando fernanda fernando filippo filomena
fiorella flavia flavio franca francesca francesco franco gabriele gabriella gaetano gaia gennaro gerardo gessica giacomo
giada giampiero giancarlo gianfranco gianluca gianluigi gianmarco gianna gianni gianpaolo gianpiero gianvito gino gioacchino
giorgia giorgio giovanna giovanni giulia giuliana giuliano giulio giuseppe giuseppina giusy grazia graziana graziano greta
guglielmo guido igor ilaria ilenia immacolata ines irene isabella italo ivan ivana ivano jacopo jessica katia lara laura
lea leonardo leonarda letizia lia lidia liliana lina linda lino lisa livia livio loredana lorella lorena lorenzo luana luca
lucia luciana luciano lucrezia ludovica ludovico luigi luigia luigina luisa manuel manuela mara marcella marcello marco
margherita maria marianna mariella marika marilena marina mario marisa marta martina martino marzia massimiliano massimo
matilde matteo mattia maura maurizio mauro melissa michela michele micaela milena mimmo mirella miriam mirko moira monica
morena nadia natale natalia nicola nicole nicoletta nicolo nino noemi nunzia nunzio olga oreste orazio oronzo ornella
orsola ottavio palma palmira paola paolo pamela pasquale patrizia patrizio peppe peppino piera piero pierluigi pietro pina
pino rachele raffaele raffaella ramona rebecca renata renato riccardo rita roberta roberto rocco rodolfo romina rosa rosalba
rosalia rosanna rosaria rosario rosetta rossana rossella ruggero sabina sabrina salvatore samantha samuele sandra sandro sara
savino sebastiano serena sergio silvana silvano silvia silvio simona simone sofia sonia stefania stefano stella susanna
tamara tania teodoro teresa tiziana tiziano tommaso tonino ugo umberto valentina valentino valeria valerio vanessa vera
veronica vincenza vincenzo vito vittoria vittorio viviana walter wanda ylenia yuri zaira""".split())
_PROTECTED = re.compile(r"\bsan mart[ií]n\b|\bqualit[aà] (?:della|di) vita\b|\bsindrome di \w+", re.I)
_CAP = r"[A-ZÀ-ÖØ-Þ][^\W\d_]*(?:['’][^\W\d_]+)?"
_PERSON = rf"{_CAP}(?:[ \t]+(?:(?:de|di|del|la|lo)[ \t]+)?{_CAP}){{0,2}}"
_CAPS = rf"{_CAP}(?:[ \t]+(?:(?:de|di|del|della|dei|degli|la|lo|da)[ \t]+)?{_CAP}){{0,2}}"
_MONTHS = "gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre"
_TITLES = (r"sig\.?[ \t]*ra|sig\.?(?:na)?|signor[ae]?|dott\.?[ \t]*ssa|dott\.?|dottor(?:e|essa)?|dr\.?(?:ssa)?|prof\.?(?:ssa)?|"
           r"avv\.?|don|suor|educat(?:ore|rice)|psicolog[oa]|psichiatra|logopedista|fisioterapista|infermier[ea]|assistente|"
           r"tutor|oss|maestr[oa]|insegnante|coordinat(?:ore|rice)|tutore|amministratore di sostegno|mamma|madre|pap[aà]|padre|"
           r"fratell[oi]|sorell[ae]|zi[oa]|nonn[oa]|cugin[oa]|figli[oa]|amic[oa]|compagn[oa]|marito|moglie|fidanzat[oa]")

# (label, pattern, group, removable). Removable items can be restored by the operator in the preview.
_PATTERNS = [
    (CODICE, re.compile(r"\[(?:%s)_\d+\]" % "|".join(LABELS)), 0, False),
    (CONTATTO, re.compile(r"[\w.+'-]+@[\w-]+(?:\.[\w-]+)+"), 0, False),
    (CONTATTO, re.compile(r"(?:https?://|www\.)\S+", re.I), 0, False),
    (CODICE, re.compile(r"\b(?:[A-Z][ ]?){6}(?:[\dLMNPQRSTUV][ ]?){2}[A-EHLMPRST][ ]?(?:[\dLMNPQRSTUV][ ]?){2}[A-Z][ ]?(?:[\dLMNPQRSTUV][ ]?){3}[A-Z]\b", re.I), 0, False),
    (CODICE, re.compile(r"\bIT[ ]?\d{2}[ ]?[A-Z](?:[ ]?[A-Z0-9]){22}\b", re.I), 0, False),
    (CODICE, re.compile(r"\b[A-Z]{2}[ ]?\d{5}[ ]?[A-Z]{2}\b|\b[A-Z]{2}[ ]?\d{7}\b|\b[A-Z]{2}[ ]?\d{3}[ ]?[A-Z]{2}\b"), 0, False),
    (DATA, re.compile(r"\b\d{1,2}[ ]?[/.\-][ ]?\d{1,2}[ ]?[/.\-][ ]?(?:\d{4}|\d{2})\b|\b\d{4}-\d{2}-\d{2}\b"), 0, True),
    (DATA, re.compile(rf"\b\d{{1,2}}[°º]?[ \t]+(?:{_MONTHS})(?:[ \t]+\d{{4}})?\b", re.I), 0, True),
    (DATA, re.compile(rf"\b(?:nat[oa]|classe)\b[^.\n]{{0,60}}?\b((?:(?:{_MONTHS})[ \t]+)?(?:19|20)\d{{2}})\b", re.I), 1, False),
    (CONTATTO, re.compile(r"(?<![\d/.,])(?:\+39[ .\-]?)?(?:3\d{2}|0\d{1,3})[ .\-/]?\d{2,4}(?:[ .\-]?\d{2,4}){1,3}(?![\d/])"), 0, False),
    (INDIRIZZO, re.compile(rf"\b(?i:via|viale|v\.le|piazza|p\.zza|piazzale|corso|c\.so|vicolo|largo|contrada|c\.da|strada|traversa)[ \t]+"
                           rf"(?:(?i:de|di|del|della|dei|degli|delle|dello|san|santa|la|le|i)[ \t]+){{0,2}}(?:\w\.[ \t]*)?{_CAPS}"
                           rf"(?:[ \t]*,?[ \t]*(?:n\.?[ \t]*|n°[ \t]*)?\d{{1,4}}(?:[ \t]*/?[ \t]*[a-zA-Z]\b)?)?"), 0, False),
    (LUOGO, re.compile(rf"\b\d{{5}}[ \t]+{_CAPS}(?:[ \t]*\([A-Z]{{2}}\))?"), 0, False),
    (LUOGO, re.compile(rf"\b(?i:nat[oa]|residente|domiciliat[oa]|abita|vive)[ \t]+(?:a|ad|in)[ \t]+({_CAPS}(?:[ \t]*\([A-Z]{{2}}\))?)"), 1, True),
    (LUOGO, re.compile(rf"\b(?i:comune|citt[aà]|provincia|paese|frazione|tribunale|ospedale|asl|procura|prefettura|questura)[ \t]+di[ \t]+({_CAPS})"), 1, True),
    (ENTE, re.compile(r"\b(?:centro|cooperativa|coop|comunit[aà]|istituto|scuola|associazione|fondazione|residenza|rsa|casa|gruppo|struttura)"
                      r"\b[^.\n\"“”«»]{0,40}[\"“«]([^\"“”«»\n]{2,60})[\"”»]", re.I), 1, True),
    (CODICE, re.compile(r"\b(?i:prot(?:ocollo)?|cartella|tessera|matricola|pratica|fascicolo)\b\.?[ \t]*(?:n\.?|nr\.?|n°)?[ \t]*([A-Z0-9][A-Z0-9/\-]*\d[A-Z0-9/\-]*)"), 1, False),
    (CODICE, re.compile(r"\bn(?:r|°|\.)?\.?[ \t]*(\d{1,7}/(?:\d{4}|\d{2}))\b", re.I), 1, True),
    (CODICE, re.compile(r"(?<![\d.,])\d{6,}(?![\d.,]\d)"), 0, True),
    (PERSONA, re.compile(rf"\b(?i:{_TITLES})(?![^\W\d_])[ \t]*[,:]?[ \t]*({_PERSON})"), 1, True),
]
_TOKEN = re.compile(r"\\?\[?\b(%s)(?:\\?[_ \-])(\d{1,4})\b\\?\]?" % "|".join(LABELS), re.I)


class AnonymizationUnavailable(RuntimeError):
    pass


@dataclass(frozen=True)
class Span:
    start: int
    end: int
    label: str
    strength: int  # higher wins on overlap
    removable: bool
    spread: bool = False  # also look for the single words elsewhere


@dataclass
class Registry:
    """People already known to Autify."""
    nome: str = ""
    cognome: str = ""
    data_nascita: str = ""
    others: list = field(default_factory=list)  # (nome, cognome)
    staff: list = field(default_factory=list)   # usernames or free-text names


@dataclass
class Result:
    texts: list
    items: list
    table: dict

    @property
    def counts(self):
        totals = {}
        for item in self.items:
            totals[item["tipo"]] = totals.get(item["tipo"], 0) + 1
        return totals


def fold(value):
    decomposed = unicodedata.normalize("NFKD", value or "")
    return "".join(c for c in decomposed if not unicodedata.combining(c)).casefold().replace("’", "'")


def words(value):
    return tuple(_WORDS.findall(fold(value)))


def clean(text):
    """Undo tricks of PDF text that would hide a name: soft hyphens, zero-width marks, hyphenated line ends."""
    text = unicodedata.normalize("NFC", text or "").replace("\r\n", "\n").replace("\xa0", " ")
    text = re.sub("[\u00ad\u200b-\u200f\u2060\ufeff]", "", text)
    return re.sub(r"(?<=[^\W\d_])-[ \t]*\n[ \t]*(?=[a-zà-ÿ])", "", text)


# --- names known to Autify ---

class _Names:
    """Word lookup, linear in the text however many people are registered."""

    def __init__(self):
        self.phrases = {}

    def add(self, tokens, label, strength, removable=False, any_case=False):
        if tokens:
            self.phrases.setdefault(tokens[0], []).append((tokens, label, strength, removable, any_case))

    def find(self, text):
        found = [(m.group(), m.start(), m.end()) for m in _WORDS.finditer(text)]
        folded = [fold(item[0]) for item in found]
        for index, first in enumerate(folded):
            for tokens, label, strength, removable, any_case in self.phrases.get(first, ()):
                last = index + len(tokens) - 1
                if tuple(folded[index:last + 1]) != tokens:
                    continue
                if any(not re.fullmatch(r"[\s\-'’._,]{1,4}", text[found[i][2]:found[i + 1][1]]) for i in range(index, last)):
                    continue
                if not any_case and not found[index][0][0].isupper():
                    continue
                yield Span(found[index][1], found[last][2], label, strength, removable)


def _known_names(registry, people=True):
    names = _Names()
    nome, cognome = words(registry.nome), words(registry.cognome)
    if nome and cognome:
        names.add(nome + cognome, UTENTE, 9, any_case=True)
        names.add(cognome + nome, UTENTE, 9, any_case=True)
    for whole in (nome, cognome):
        names.add(whole, UTENTE, 8, any_case=True)
        if len(whole) > 1:
            for part in whole:
                if len(part) > 2 and part not in _PARTICLES:
                    names.add((part,), UTENTE, 8, any_case=True)
    if people:
        for other_nome, other_cognome in registry.others:
            first, last = words(other_nome), words(other_cognome)
            if first and last:
                names.add(first + last, PERSONA, 7, any_case=True)
                names.add(last + first, PERSONA, 7, any_case=True)
            for part in (first, last):
                if part and len("".join(part)) > 2:
                    names.add(part, PERSONA, 5)
        for account in registry.staff:
            parts = words(account)
            if not parts or set(parts) & _GENERIC_ACCOUNTS:
                continue
            if len("".join(parts)) > 3:
                names.add(parts, PERSONA, 6, any_case=len(parts) > 1)
            for part in parts:
                if len(part) > 3:
                    names.add((part,), PERSONA, 5)
    return names


def _variants(registry, text):
    """Initials and diminutives of the utente."""
    nome, cognome = words(registry.nome), words(registry.cognome)
    if nome and cognome:
        a, b = nome[0][0].upper(), cognome[0][0].upper()
        for match in re.finditer(rf"(?<!\w)(?:{a}\.[ ]?{b}|{b}\.[ ]?{a})\.", text):
            yield Span(match.start(), match.end(), UTENTE, 8, False)
    if nome and len(nome[0]) > 3:
        stem = nome[0].rstrip("aeio")
        for match in _WORDS.finditer(text):
            word = fold(match.group())
            if match.group()[0].isupper() and re.fullmatch(re.escape(stem) + r"i?(?:n|ett|ucci|ell|on|uzz|olin)[oaie]", word) and word != nome[0]:
                yield Span(match.start(), match.end(), PERSONA, 6, True)


def _relatives(registry, text, spans, people):
    """'Angela Rossi' next to utente 'Mario Rossi' is somebody else: mask the whole name as another person."""
    own = set(words(registry.nome)) | set(words(registry.cognome))
    for span in spans:
        if span.label != UTENTE or span.strength != 8 or text[span.start:span.end].isupper():
            yield span
            continue
        start, end = span.start, span.end
        before = re.search(rf"({_CAP})[ \t]+$", text[max(0, start - 40):start])
        after = re.match(rf"[ \t]+({_CAP})", text[end:end + 40])
        if before and _other_name(before.group(1), own):
            first = start - len(before.group(0))
            # An ordinary first word of a sentence also has a capital: there, trust it only if recognised as a name.
            if not _sentence_start(text, first) or any(p.start <= first < p.end for p in people):
                start = first
        if after and _other_name(after.group(1), own):
            end += len(after.group(0))
        yield span if (start, end) == (span.start, span.end) else Span(start, end, PERSONA, 9, False)


def _other_name(word, own):
    folded = fold(word)
    return len(folded) > 2 and folded not in own | _DOMAIN | _PARTICLES and not re.fullmatch(_TITLES, folded, re.I)


def _sentence_start(text, index):
    before = text[max(0, index - 40):index]
    return (index <= 40 and not before.strip()) or bool(re.search(r"[.!?:\n]\s*$", before))


# --- Presidio and the local Italian model ---

_engine = None
_engine_lock = threading.Lock()
_NER = {"PERSON": PERSONA, "LOCATION": LUOGO, "ORGANIZATION": ENTE}
_IDS = ["IT_FISCAL_CODE", "IT_VAT_CODE", "IT_IDENTITY_CARD", "IT_PASSPORT", "IT_DRIVER_LICENSE"]


def _analyzer():
    global _engine
    with _engine_lock:
        if _engine is None:
            try:
                from presidio_analyzer import AnalyzerEngine, RecognizerRegistry
                from presidio_analyzer.nlp_engine import NlpEngineProvider
                from presidio_analyzer.predefined_recognizers import (
                    ItDriverLicenseRecognizer, ItFiscalCodeRecognizer, ItIdentityCardRecognizer,
                    ItPassportRecognizer, ItVatCodeRecognizer, SpacyRecognizer)
                nlp = NlpEngineProvider(nlp_configuration={"nlp_engine_name": "spacy", "models": [
                    {"lang_code": "it", "model_name": "it_core_news_md"}]}).create_engine()
                registry = RecognizerRegistry(supported_languages=["it"])
                # Presidio's own e-mail and URL recognizers download a domain list: ours work offline.
                registry.add_recognizer(SpacyRecognizer(supported_language="it", supported_entities=list(_NER)))
                for recognizer in (ItFiscalCodeRecognizer, ItVatCodeRecognizer, ItIdentityCardRecognizer,
                                   ItPassportRecognizer, ItDriverLicenseRecognizer):
                    registry.add_recognizer(recognizer(supported_language="it"))
                _engine = AnalyzerEngine(nlp_engine=nlp, registry=registry, supported_languages=["it"])
            except Exception as error:
                raise AnonymizationUnavailable("Anonimizzazione non disponibile") from error
    return _engine


def _detected(text):
    lowered = re.sub(r"[A-ZÀ-ÖØ-Þ]{3,}", lambda m: m.group()[0] + m.group()[1:].lower(), text)
    # Names in capitals are often missed: read the text a second time with normal capitalisation.
    versions = [text] if lowered == text or len(lowered) != len(text) else [text, lowered]
    try:
        for version in versions:
            for hit in _analyzer().analyze(text=version, language="it", entities=list(_NER) + _IDS):
                label = _NER.get(hit.entity_type)
                if not label:
                    if hit.score >= 0.4:
                        yield Span(hit.start, hit.end, CODICE, 4, True)
                    continue
                for piece in re.finditer(r"[^\n\t]+", text[hit.start:hit.end]):
                    found = list(_WORDS.finditer(piece.group()))
                    useful = [w for w in found if fold(w.group()) not in _DOMAIN | _PARTICLES and w.group()[0].isupper()]
                    if not useful or max(len(w.group()) for w in useful) < 2:
                        continue
                    offset = hit.start + piece.start()
                    yield Span(offset + useful[0].start(), offset + useful[-1].end(), label, 2 if label == PERSONA else 1,
                               True, label == PERSONA)
    except AnonymizationUnavailable:
        raise
    except Exception as error:
        raise AnonymizationUnavailable("Anonimizzazione non riuscita") from error


def _first_names(text):
    ordinary = set(re.findall(r"\b[a-zà-ÿ]+\b", text))
    for match in _WORDS.finditer(text):
        word = match.group()
        if word[0].isupper() and fold(word) in _FIRST_NAMES and word.lower() not in ordinary:
            yield Span(match.start(), match.end(), PERSONA, 1, True, True)


# --- masking ---

def _is_birth_date(value, birth):
    digits, target = re.findall(r"\d+", value), re.findall(r"\d+", (birth or "")[:10])
    if len(target) != 3 or len(digits) != 3:
        return False
    year = next((d for d in target if len(d) == 4), "")
    norm = lambda parts: sorted(int(p) for p in parts)
    if len(digits[-1]) == 2 and len(digits[0]) <= 2:
        digits[-1] = year[:2] + digits[-1]
    return norm(digits) == norm(target)


def _collect(text, registry, names, ner):
    if not ner:
        return list(names.find(text)) + [s for s in _variants(registry, text) if s.label == UTENTE]
    detected = list(_detected(text)) + list(_first_names(text))
    spans = list(_relatives(registry, text, names.find(text), [s for s in detected if s.label == PERSONA]))
    spans += _variants(registry, text)
    for label, pattern, group, removable in _PATTERNS:
        for match in pattern.finditer(text):
            value = match.group(group)
            if label == PERSONA and all(w in _DOMAIN for w in words(value)):
                continue
            keepable = removable and not (label == DATA and _is_birth_date(value, registry.data_nascita))
            spans.append(Span(match.start(group), match.end(group), label, 4 if label != PERSONA else 3, keepable, label == PERSONA))
    return spans + detected


def _resolve(text, spans):
    """Strongest first; a weaker, longer finding keeps the parts that stronger ones do not cover."""
    protected, taken = bytearray(len(text)), bytearray(len(text))
    for match in _PROTECTED.finditer(text):
        protected[match.start():match.end()] = b"\x01" * (match.end() - match.start())
    chosen = []
    for span in sorted(spans, key=lambda s: (-s.strength, s.start - s.end)):
        if span.strength < 9 and all(protected[span.start:span.end]):
            continue
        for free in re.finditer(rb"\x00+", taken[span.start:span.end]):
            a, b = span.start + free.start(), span.start + free.end()
            if b - a < span.end - span.start:
                rest = text[a:b]
                if not re.search(r"\d", rest) and not any(
                        w[0].isupper() and fold(w) not in _DOMAIN | _PARTICLES for w in _WORDS.findall(rest)):
                    continue
                a += len(rest) - len(rest.lstrip(" ,.;:-"))
                b -= len(rest) - len(rest.rstrip(" ,;:-"))
            taken[a:b] = b"\x01" * (b - a)
            chosen.append(Span(a, b, span.label, span.strength, span.removable, span.spread))
    return sorted(chosen, key=lambda s: s.start)


def mask(texts, registry, *, extra=(), keep=()):
    """Mask [(text, full)] with one shared token table; `full` False applies only the utente's own names."""
    prepared = [(clean(text), full) for text, full in texts]
    names, own = _known_names(registry), _known_names(registry, people=False)
    keep = {fold(value).strip() for value in keep}
    for value in extra:
        names.add(words(value), ALTRO, 10, any_case=True)
    literal = [re.compile(r"(?<!\w)" + re.escape(clean(v).strip()) + r"(?!\w)", re.I) for v in extra if v.strip() and not words(v)]
    found = []
    for text, full in prepared:
        spans = _collect(text, registry, names if full else own, full)
        if full:
            spans += [Span(m.start(), m.end(), ALTRO, 10, False) for pattern in literal for m in pattern.finditer(text)]
        found.append(spans)

    # A name recognised once is masked wherever it appears, unless it is also an ordinary word of the text.
    ordinary = {w for text, _ in prepared for w in _WORDS.findall(text) if w.islower()}
    spread = _Names()
    for (text, _), spans in zip(prepared, found):
        for span in spans:
            if span.spread and fold(text[span.start:span.end]).strip() not in keep:
                for word in _WORDS.findall(text[span.start:span.end]):
                    if len(word) > 2 and word[0].isupper() and word.lower() not in ordinary and fold(word) not in _DOMAIN | _PARTICLES:
                        spread.add((fold(word),), PERSONA, 1, True)

    numbers, table, items, output = {}, {}, {}, []
    full_name = " ".join(filter(None, (registry.nome.strip(), registry.cognome.strip())))
    for (text, full), spans in zip(prepared, found):
        if full:
            spans = spans + list(spread.find(text))
        spans = [s for s in spans if not (s.removable and fold(text[s.start:s.end]).strip() in keep)]
        parts, position = [], 0
        for span in _resolve(text, spans):
            value = text[span.start:span.end]
            key = (span.label, "" if span.label == UTENTE else " ".join(fold(value).split()))
            if key not in numbers:
                numbers[key] = 1 + sum(1 for label, _ in numbers if label == span.label)
                token = f"[{span.label}_{numbers[key]}]"
                table[token] = full_name if span.label == UTENTE else value
                items[token] = {"codice": token, "tipo": span.label, "valore": table[token],
                                "occorrenze": 0, "ripristinabile": span.removable}
            token = f"[{span.label}_{numbers[key]}]"
            items[token]["occorrenze"] += 1
            items[token]["ripristinabile"] &= span.removable
            parts += [text[position:span.start], token]
            position = span.end
        output.append("".join(parts) + text[position:])
    return Result(output, list(items.values()), table)


def leaks(texts, registry):
    """Last check on what is about to leave: the utente's full name in any spelling, or a tax code."""
    nome, cognome = "".join(words(registry.nome)), "".join(words(registry.cognome))
    for text in texts:
        bare = re.sub(r"\[(?:%s)_\d+\]" % "|".join(LABELS), " ", text)
        letters = re.sub(r"[\W\d_]+", "", fold(bare))
        # Short names would match by chance inside ordinary words.
        if nome and cognome and len(nome + cognome) >= 8 and (nome + cognome in letters or cognome + nome in letters):
            return True
        if _PATTERNS[3][1].search(bare):
            return True
    return False


def restore(text, table):
    """Put the original values back. Returns (text, codes left unresolved)."""
    unresolved = set()

    def replace(match):
        token = f"[{match.group(1).upper()}_{int(match.group(2))}]"
        # Without brackets only the exact code counts: "la persona 2" is ordinary text.
        if "[" not in match.group() and token[1:-1] != match.group().replace("\\", ""):
            return match.group()
        if token in table:
            return table[token]
        if "[" in match.group():
            unresolved.add(token)
        return match.group()
    return _TOKEN.sub(replace, text), sorted(unresolved)
