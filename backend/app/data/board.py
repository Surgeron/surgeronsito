from __future__ import annotations

from app.models import Tile


BOARD_SIZE = 44

GROUP_COLORS: dict[str, str] = {
    "marron": "#7f4f24",
    "celeste": "#48cae4",
    "rosa": "#e05780",
    "naranja": "#f77f00",
    "rojo": "#d62828",
    "amarillo": "#e9c46a",
    "verde": "#2a9d8f",
    "azul": "#1d3557",
    "estacion": "#4a4e69",
    "servicio": "#6c757d",
    "hito": "#c9a227",
}


def _prop(
    index: int,
    name: str,
    group: str,
    price: int,
    house_cost: int,
    rents: list[int],
    description: str = "",
) -> Tile:
    return Tile(
        index=index,
        name=name,
        type="property",
        group=group,
        price=price,
        base_rent=rents[0],
        house_cost=house_cost,
        rent_levels=rents,
        description=description,
    )


BOARD_TILES: list[Tile] = [
    # Lado inferior (0 -> 11)
    Tile(
        index=0,
        name="Salida · Aguinaldo",
        type="corner_go",
        description="Cobrá $2.000 al pasar o caer acá. ¡Que alcance para las empanadas!",
    ),
    _prop(1, "Alto Comedero", "marron", 600, 500, [40, 200, 500, 1200, 1800, 2500]),
    Tile(
        index=2,
        name="Peña & Chiste",
        type="joke_card",
        description="Sacás una carta de chiste interno / anécdota jujeña.",
    ),
    _prop(3, "Barrio Gorriti", "marron", 700, 500, [50, 250, 600, 1400, 2100, 2800]),
    Tile(
        index=4,
        name="Rentas Provinciales",
        type="tax",
        tax_amount=1000,
        description="Pagás $1.000 de impuestos (va al Pozo Comunitario si está activo).",
    ),
    Tile(
        index=5,
        name="Terminal de Ómnibus",
        type="station",
        group="estacion",
        price=2000,
        base_rent=250,
        description="Estación. Alquiler: $250 / $500 / $1.000 / $2.000 según cuántas estaciones tengas.",
    ),
    _prop(6, "San Antonio", "celeste", 1000, 500, [60, 300, 800, 1800, 2600, 3400]),
    Tile(
        index=7,
        name='Estadio 23 de Agosto "El Lobo"',
        type="special_hito",
        group="hito",
        price=2600,
        base_rent=400,
        hito_id="estadio_lobo",
        description="HITO: Alquiler = suma de dados × $150 (×2 si sacó dobles). Pasiva: cobrás $150 del banco cada vez que cualquier jugador saca dobles.",
    ),
    _prop(8, "El Carmen", "celeste", 1100, 500, [70, 350, 900, 2000, 2900, 3700]),
    _prop(9, "Dique La Ciénaga", "celeste", 1200, 500, [80, 400, 1000, 2200, 3200, 4000]),
    Tile(
        index=10,
        name="Carta Rota",
        type="special_card",
        description="Robás una Carta Especial rota pero balanceada.",
    ),
    Tile(
        index=11,
        name="Comisaría 1ª",
        type="corner_jail",
        description="De visita, o detenido hasta sacar dobles o pagar $500 de fianza.",
    ),
    # Lado izquierdo (12 -> 22)
    _prop(12, "San Pedro", "rosa", 1400, 1000, [100, 500, 1300, 2800, 4000, 5000]),
    Tile(
        index=13,
        name="EJESA",
        type="utility",
        group="servicio",
        price=1500,
        base_rent=100,
        description="Servicio eléctrico. Alquiler = suma de dados × $60 (× $140 si tenés ambos servicios).",
    ),
    _prop(14, "Libertador Gral. San Martín", "rosa", 1500, 1000, [110, 550, 1400, 3000, 4300, 5400]),
    _prop(15, "Parque Calilegua", "rosa", 1600, 1000, [120, 600, 1500, 3200, 4600, 5800]),
    Tile(
        index=16,
        name="Aeropuerto Horacio Guzmán",
        type="station",
        group="estacion",
        price=2000,
        base_rent=250,
        description="Estación. Alquiler escala con las estaciones que poseas.",
    ),
    Tile(
        index=17,
        name="Ingenio Ledesma",
        type="special_hito",
        group="hito",
        price=2800,
        base_rent=280,
        hito_id="ingenio_ledesma",
        description="HITO: Alquiler $280 + dividendo de zafra +$350 cada vez que pasás por Salida. ¡Si juntás ambos Ingenios, todo vale ×2!",
    ),
    _prop(18, "Abra Pampa", "naranja", 1800, 1000, [140, 700, 1800, 3800, 5200, 6500]),
    Tile(
        index=19,
        name="Evento Global",
        type="global_event",
        description="Se activa un Evento Global que afecta a toda la provincia.",
    ),
    _prop(20, "Susques", "naranja", 1900, 1000, [150, 750, 1900, 4000, 5500, 6900]),
    _prop(21, "La Quiaca", "naranja", 2000, 1000, [160, 800, 2000, 4200, 5800, 7200]),
    Tile(
        index=22,
        name="Peña & Pozo Comunitario",
        type="corner_free_parking",
        description="Descanso carnavalero. ¡Si el Pozo Comunitario está activo, te llevás todo lo acumulado!",
    ),
    # Lado superior (23 -> 33)
    _prop(23, "Plaza Belgrano Centro", "rojo", 2200, 1500, [180, 900, 2300, 4800, 6500, 8000]),
    Tile(
        index=24,
        name="Peña & Chiste",
        type="joke_card",
        description="Sacás una carta de chiste interno / anécdota jujeña.",
    ),
    _prop(25, "Peatonal Belgrano", "rojo", 2300, 1500, [190, 950, 2400, 5000, 6800, 8400]),
    _prop(26, "Ciudad Cultural", "rojo", 2400, 1500, [200, 1000, 2600, 5400, 7200, 8800]),
    Tile(
        index=27,
        name="Tren Solar de la Quebrada",
        type="station",
        group="estacion",
        price=2000,
        base_rent=250,
        description="Estación. Alquiler escala con las estaciones que poseas.",
    ),
    Tile(
        index=28,
        name="Ingenio La Esperanza",
        type="special_hito",
        group="hito",
        price=2800,
        base_rent=280,
        hito_id="ingenio_esperanza",
        description="HITO: Alquiler $280 + dividendo +$350 en Salida. Con Ingenio Ledesma forma el Consorcio Azucarero (×2).",
    ),
    _prop(29, "Lozano", "amarillo", 2600, 1500, [220, 1100, 2800, 5800, 7800, 9400]),
    Tile(
        index=30,
        name="Agua Potable de Jujuy",
        type="utility",
        group="servicio",
        price=1500,
        base_rent=100,
        description="Servicio de agua. Alquiler = suma de dados × $60 (× $140 si tenés ambos servicios).",
    ),
    _prop(31, "Yala", "amarillo", 2700, 1500, [230, 1150, 3000, 6000, 8100, 9800]),
    _prop(32, "Termas de Reyes", "amarillo", 2800, 1500, [240, 1200, 3200, 6400, 8500, 10200]),
    Tile(
        index=33,
        name="Corte en la RN9",
        type="corner_go_to_jail",
        description="Quedaste varado en el corte y te escoltan directo a Comisaría 1ª.",
    ),
    # Lado derecho (34 -> 43)
    _prop(34, "Maimará", "verde", 3000, 2000, [260, 1300, 3500, 7000, 9200, 11000]),
    _prop(35, "Tilcara", "verde", 3100, 2000, [280, 1400, 3700, 7400, 9600, 11600]),
    Tile(
        index=36,
        name="Carta Rota",
        type="special_card",
        description="Robás una Carta Especial rota pero balanceada.",
    ),
    _prop(37, "Humahuaca", "verde", 3200, 2000, [300, 1500, 4000, 7800, 10200, 12200]),
    Tile(
        index=38,
        name="Paso de Jama",
        type="station",
        group="estacion",
        price=2000,
        base_rent=250,
        description="Estación. Alquiler escala con las estaciones que poseas.",
    ),
    Tile(
        index=39,
        name="Feria de Perico",
        type="special_hito",
        group="hito",
        price=2400,
        base_rent=200,
        hito_id="feria_perico",
        description="HITO: Alquiler progresivo = máx($200, $120 × cantidad de propiedades del que cae acá). ¡Castiga al puntero!",
    ),
    Tile(
        index=40,
        name="Evento Global",
        type="global_event",
        description="Se activa un Evento Global que afecta a toda la provincia.",
    ),
    _prop(41, "Purmamarca (7 Colores)", "azul", 3600, 2000, [360, 1800, 4800, 9200, 11800, 14200]),
    Tile(
        index=42,
        name="Peaje Ruta 9",
        type="tax",
        tax_amount=1200,
        description="Pagás $1.200 de peaje (va al Pozo Comunitario si está activo).",
    ),
    _prop(43, "Salinas Grandes", "azul", 4000, 2000, [450, 2200, 5600, 10800, 13600, 16500]),
]

assert len(BOARD_TILES) == BOARD_SIZE, f"Expected {BOARD_SIZE} tiles, got {len(BOARD_TILES)}"

COLOR_GROUPS: dict[str, list[int]] = {}
for _tile in BOARD_TILES:
    if _tile.type == "property" and _tile.group:
        COLOR_GROUPS.setdefault(_tile.group, []).append(_tile.index)
