import copy
from datetime import datetime

import pytest
from fastapi import HTTPException

from app import sis_correction


class Collection:
    def __init__(self, documents):
        self.documents = documents

    def _match(self, doc, query):
        return all((key in doc) == value["$exists"] if isinstance(value, dict) else doc.get(key) == value
                   for key, value in query.items())

    async def find(self, query, session=None):
        for doc in [d for d in self.documents if self._match(d, query)]:
            yield copy.deepcopy(doc)

    async def find_one(self, query, session=None):
        return next((d for d in self.documents if self._match(d, query)), None)

    async def update_one(self, query, update, session=None):
        doc = await self.find_one(query)
        doc.update(copy.deepcopy(update.get("$set", {})))
        for key in update.get("$unset", {}):
            doc.pop(key, None)


@pytest.fixture
def db(monkeypatch):
    class Database:
        evaluations = Collection([{
            "_id": 1, "id_valutazione": "ev1", "id_paziente": "p1", "data_compilazione": datetime(2026, 12, 10),
            "risposte": [{"codice_domanda": "D7", "punteggio": {"F": 4, "D": 4, "T": 4}},
                         {"codice_domanda": "B2", "punteggio": {"F": 3, "D": 2, "T": 1}},
                         {"codice_domanda": "M1", "punteggio": 2}]}])
        patients = Collection([{"id": "p1", "nome": "Utente", "cognome": "Prova"}])

    async def run(callback):
        return await callback(None)

    async def nothing(*args, **kwargs):
        return None

    monkeypatch.setattr(sis_correction, "database", Database)
    monkeypatch.setattr(sis_correction, "atomic", run)
    monkeypatch.setattr(sis_correction, "touch_patient", nothing)
    monkeypatch.setattr(sis_correction, "record", nothing)
    return Database


def scores(db):
    return db.evaluations.documents[0]["risposte"][0]["punteggio"]


@pytest.mark.asyncio
async def test_preview_changes_nothing_then_apply_and_undo(db):
    found = await sis_correction.preview()
    assert found["totale_voti"] == 1 and found["annullabili"] == 0
    assert found["valutazioni"][0]["voti"] == [{"domanda": "D7", "dimensione": "F", "prima": 4, "dopo": 2}]
    assert scores(db)["F"] == 4
    assert await sis_correction.apply(found["conferma"], "admin") == {"valutazioni": 1, "voti": 1}
    assert scores(db) == {"F": 2, "D": 4, "T": 4}
    assert (await sis_correction.preview())["annullabili"] == 1
    assert await sis_correction.undo("admin") == {"voti_ripristinati": 1, "voti_non_toccati": 0}
    assert scores(db)["F"] == 4 and "correzioni_sis" not in db.evaluations.documents[0]


@pytest.mark.asyncio
async def test_apply_refuses_a_stale_preview(db):
    found = await sis_correction.preview()
    db.evaluations.documents[0]["risposte"][1]["punteggio"]["F"] = 4
    with pytest.raises(HTTPException) as error:
        await sis_correction.apply(found["conferma"], "admin")
    assert error.value.status_code == 409 and scores(db)["F"] == 4


@pytest.mark.asyncio
async def test_undo_keeps_a_score_edited_after_the_correction(db):
    await sis_correction.apply((await sis_correction.preview())["conferma"], "admin")
    scores(db)["F"] = 1
    assert await sis_correction.undo("admin") == {"voti_ripristinati": 0, "voti_non_toccati": 1}
    assert scores(db)["F"] == 1
