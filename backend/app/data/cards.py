from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from app.models import CardRarity, CardTiming

CHISTES_PATH = Path(__file__).resolve().parent / "chistes.json"


def load_jokes() -> list[dict[str, Any]]:
    with CHISTES_PATH.open("r", encoding="utf-8") as fh:
        data = json.load(fh)
    return data if isinstance(data, list) else []


SPECIAL_CARDS: dict[str, dict[str, Any]] = {
    "okupa": {
        "name": "Okupa",
        "description": "Al caer en una propiedad ajena: no pagás alquiler, el dueño te paga el 50% (tope $1.000) y bloqueás la casilla por 2 turnos.",
        "counterweight": "Quedás atrincherado 2 turnos sin moverte y el dueño puede desalojarte (dados 8+ o $300) mandándote a Comisaría 1ª.",
        "rarity": "mythic",
        "timing": "rent_decision",
        "weight": 2,
        "requires_target_player": False,
        "requires_target_tile": False,
        "requires_own_tile": False,
    },
    "amparo": {
        "name": "Amparo Judicial",
        "description": "Contraataque instantáneo: anula una Carta Rota que te apunte (incluyendo Okupa, Expropiación o Viento Norte) o esquiva un alquiler entero.",
        "counterweight": "Un solo uso; ocupa espacio en tu mano de máximo 2 cartas.",
        "rarity": "epic",
        "timing": "reaction",
        "weight": 3,
        "requires_target_player": False,
        "requires_target_tile": False,
        "requires_own_tile": False,
    },
    "expropiacion": {
        "name": "Expropiación Express",
        "description": "Cambiás una propiedad tuya sin casas por una propiedad rival (fuera de monopolio completo o sin casas).",
        "counterweight": "Pagás el 50% del valor de la propiedad rival al Pozo/Banco y perdés tu próximo cobro de alquiler.",
        "rarity": "mythic",
        "timing": "turn",
        "weight": 2,
        "requires_target_player": False,
        "requires_target_tile": True,
        "requires_own_tile": True,
    },
    "corte_rn9": {
        "name": "Corte de Ruta RN9",
        "description": "Bloqueás cualquier casilla durante 1 ronda completa. El próximo que pase o caiga frena obligado ahí.",
        "counterweight": "Solo dura 1 ronda y el afectado gana inmunidad a cortes por 2 rondas.",
        "rarity": "normal",
        "timing": "turn",
        "weight": 4,
        "requires_target_player": False,
        "requires_target_tile": True,
        "requires_own_tile": False,
    },
    "viento_norte": {
        "name": "Viento Norte",
        "description": "Empujás a un rival +3 casillas hacia adelante (¡ideal para mandarlo a tus propiedades o a impuestos!).",
        "counterweight": "Cuesta $250 al Pozo/Banco activarla y el rival puede responder con Amparo.",
        "rarity": "epic",
        "timing": "turn",
        "weight": 3,
        "requires_target_player": True,
        "requires_target_tile": False,
        "requires_own_tile": False,
    },
    "temporada_alta": {
        "name": "Temporada Alta en la Quebrada",
        "description": "Tus alquileres valen ×2 durante las próximas 2 rondas.",
        "counterweight": "Al cobrar alquileres bonificados o al vencer, pagás $150 de mantenimiento por cada casa que tengas.",
        "rarity": "epic",
        "timing": "turn",
        "weight": 3,
        "requires_target_player": False,
        "requires_target_tile": False,
        "requires_own_tile": False,
    },
    "ofrenda_pachamama": {
        "name": "Ofrenda a la Pachamama",
        "description": "Construís 1 casa gratis en cada propiedad de un grupo donde tengas monopolio (o cobrás $600 si aún no tenés monopolio).",
        "counterweight": "Repartís $200 de ofrenda a cada jugador rival.",
        "rarity": "normal",
        "timing": "turn",
        "weight": 3,
        "requires_target_player": False,
        "requires_target_tile": False,
        "requires_own_tile": False,
    },
}

CHAOS_SUPER_CARDS: dict[str, dict[str, Any]] = {
    "mega_okupa": {
        "name": "MEGA OKUPA",
        "description": "MODO CAOS: No pagás alquiler, el dueño te paga el 100% del alquiler (tope $2.000) y bloqueás la casilla 3 turnos.",
        "counterweight": "Si logran desalojarte, vas a Comisaría 1ª y pagás $600 de multa al dueño.",
        "rarity": "chaos",
        "timing": "rent_decision",
        "weight": 2,
        "requires_target_player": False,
        "requires_target_tile": False,
        "requires_own_tile": False,
    },
    "robo_hito": {
        "name": "Intervención Provincial",
        "description": "MODO CAOS: Confiscás una propiedad rival (o Hito Jujeño) que tenga menos de 2 casas.",
        "counterweight": "Pagás el 65% de su valor al Pozo/Banco y el rival puede frenarla con Amparo.",
        "rarity": "chaos",
        "timing": "turn",
        "weight": 2,
        "requires_target_player": False,
        "requires_target_tile": True,
        "requires_own_tile": False,
    },
    "terremoto_quebrada": {
        "name": "Alud en el Volcán",
        "description": "MODO CAOS: Demuele 1 casa de TODAS las propiedades construidas de todos los rivales.",
        "counterweight": "Pagás $500 al Pozo Comunitario por logística de emergencia.",
        "rarity": "chaos",
        "timing": "turn",
        "weight": 2,
        "requires_target_player": False,
        "requires_target_tile": False,
        "requires_own_tile": False,
    },
    "dolarizacion": {
        "name": "Dolarización Express",
        "description": "MODO CAOS: Robás $500 a cada rival y avanzás directo hasta Salida cobrando el aguinaldo.",
        "counterweight": "Al activar el shock perdés 1 carta extra si tenías otra, o pagás $200 de comisión.",
        "rarity": "chaos",
        "timing": "turn",
        "weight": 2,
        "requires_target_player": False,
        "requires_target_tile": False,
        "requires_own_tile": False,
    },
}

GLOBAL_EVENTS: list[dict[str, Any]] = [
    {
        "event_id": "carnaval_humahuaca",
        "name": "Carnaval de Humahuaca",
        "description": "Todos los alquileres valen 50% por 1 ronda, pero pasar por Salida paga doble aguinaldo ($4.000).",
        "rounds": 1,
        "is_chaos": False,
    },
    {
        "event_id": "corte_total_rn9",
        "name": "Corte Total en la RN9",
        "description": "Tránsito restringido: nadie puede avanzar más de 6 casillas por tirada durante 1 ronda.",
        "rounds": 1,
        "is_chaos": False,
    },
    {
        "event_id": "inflacion",
        "name": "Inflación Provincial",
        "description": "Durante 2 rondas, comprar propiedades y casas cuesta +30% y los alquileres suben +25%.",
        "rounds": 2,
        "is_chaos": False,
    },
    {
        "event_id": "viento_norte_global",
        "name": "Zonda / Viento Norte",
        "description": "Instantáneo: todos retroceden 2 casillas de golpe.",
        "rounds": 0,
        "is_chaos": False,
    },
    {
        "event_id": "clasico_lobo",
        "name": "Clásico en el 23 de Agosto",
        "description": "Instantáneo: todos pagan $150 de entrada al dueño del Estadio del Lobo (o al Pozo si está libre).",
        "rounds": 0,
        "is_chaos": False,
    },
    {
        "event_id": "dia_pachamama",
        "name": "Día de la Pachamama",
        "description": "Instantáneo: todos los jugadores reciben $400 del banco para brindar con chicha.",
        "rounds": 0,
        "is_chaos": False,
    },
]

CHAOS_GLOBAL_EVENTS: list[dict[str, Any]] = [
    {
        "event_id": "bajada_diablos",
        "name": "Bajada de los Diablos",
        "description": "MODO CAOS: Todos pasan 1 Carta Especial de su mano al siguiente jugador en la mesa.",
        "rounds": 0,
        "is_chaos": True,
    },
    {
        "event_id": "paro_general",
        "name": "Paro General",
        "description": "MODO CAOS (1 ronda): Estaciones e Ingenios no pagan alquiler ni dividendos, e impuestos valen ×2.",
        "rounds": 1,
        "is_chaos": True,
    },
    {
        "event_id": "lluvia_de_empanadas",
        "name": "Lluvia de Empanadas",
        "description": "MODO CAOS: ¡Todos reciben 1 Carta Especial aleatoria (incluso Supercartas)!",
        "rounds": 0,
        "is_chaos": True,
    },
]


def get_card_pool(chaos_mode: bool) -> dict[str, dict[str, Any]]:
    pool = dict(SPECIAL_CARDS)
    if chaos_mode:
        pool.update(CHAOS_SUPER_CARDS)
    return pool


def get_event_pool(chaos_mode: bool) -> list[dict[str, Any]]:
    events = list(GLOBAL_EVENTS)
    if chaos_mode:
        events.extend(CHAOS_GLOBAL_EVENTS)
    return events
