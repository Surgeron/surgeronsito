from __future__ import annotations

from typing import Any, Literal
from pydantic import BaseModel, Field


TileType = Literal[
    "corner_go",
    "property",
    "station",
    "utility",
    "special_hito",
    "tax",
    "joke_card",
    "special_card",
    "global_event",
    "corner_jail",
    "corner_free_parking",
    "corner_go_to_jail",
]

TurnPhase = Literal[
    "lobby",
    "awaiting_roll",
    "awaiting_buy_decision",
    "auction",
    "awaiting_rent_decision",
    "awaiting_counter_reaction",
    "awaiting_end_turn",
    "game_over",
]

CardRarity = Literal["normal", "epic", "mythic", "chaos"]
CardTiming = Literal["turn", "rent_decision", "reaction"]
LogKind = Literal["info", "card", "event", "auction", "okupa", "joke", "danger"]


class RoomSettings(BaseModel):
    free_parking_pot: bool = True
    auctions_enabled: bool = True
    chaos_mode: bool = False
    starting_cash: int = 15000
    max_players: int = 6


class Tile(BaseModel):
    index: int
    name: str
    type: TileType
    group: str = ""
    price: int = 0
    base_rent: int = 0
    house_cost: int = 0
    rent_levels: list[int] = Field(default_factory=list)
    tax_amount: int = 0
    hito_id: str | None = None
    description: str = ""


class SpecialCardInstance(BaseModel):
    uid: str
    card_id: str
    name: str
    description: str
    counterweight: str = ""
    rarity: CardRarity = "normal"
    timing: CardTiming = "turn"
    requires_target_player: bool = False
    requires_target_tile: bool = False
    requires_own_tile: bool = False


class ActiveGlobalEvent(BaseModel):
    event_id: str
    name: str
    description: str
    rounds_remaining: int
    is_chaos: bool = False


class OkupaStatus(BaseModel):
    tile_index: int
    squatter_id: str
    turns_remaining: int
    is_mega: bool = False


class AuctionState(BaseModel):
    tile_index: int
    current_bid: int = 0
    highest_bidder_id: str | None = None
    active_bidders: list[str] = Field(default_factory=list)
    passed_players: list[str] = Field(default_factory=list)


class PendingRentDecision(BaseModel):
    payer_id: str
    owner_id: str
    tile_index: int
    amount: int
    can_okupa: bool = False
    can_mega_okupa: bool = False
    can_amparo: bool = False


class PendingReaction(BaseModel):
    reaction_id: str
    attacker_id: str
    target_id: str
    card_uid: str
    card_id: str
    card_name: str
    summary: str
    payload: dict[str, Any] = Field(default_factory=dict)
    expires_at: float
    previous_phase: TurnPhase = "awaiting_end_turn"


class Player(BaseModel):
    id: str
    name: str
    token: str
    cash: int = 15000
    position: int = 0
    in_jail: bool = False
    jail_turns: int = 0
    bankrupt: bool = False
    connected: bool = True
    hand: list[SpecialCardInstance] = Field(default_factory=list)
    played_card_this_turn: bool = False
    skip_next_rent_income: bool = False
    double_rent_rounds: int = 0
    double_rent_paid_count: int = 0
    okupa_tile: int | None = None
    okupa_turns: int = 0
    eviction_attempted_this_turn: bool = False


class PropertyOwnership(BaseModel):
    owner_id: str
    houses: int = 0  # 0..4 casas, 5 = hotel
    mortgaged: bool = False


class LogEntry(BaseModel):
    id: str
    timestamp: float
    text: str
    kind: LogKind = "info"


class ChatMessage(BaseModel):
    id: str
    player_id: str
    player_name: str
    token: str
    text: str
    timestamp: float


class TradeOffer(BaseModel):
    id: str
    from_player_id: str
    to_player_id: str
    offer_cash: int = 0
    offer_tiles: list[int] = Field(default_factory=list)
    request_cash: int = 0
    request_tiles: list[int] = Field(default_factory=list)


class CardReveal(BaseModel):
    id: str
    kind: Literal["special_card", "joke", "global_event"]
    card_id: str = ""
    title: str
    subtitle: str = ""
    description: str
    counterweight: str = ""
    rarity: str = "normal"
    player_id: str | None = None


class RentPaymentNotice(BaseModel):
    id: str
    payer_id: str
    receiver_id: str
    tile_index: int
    amount: int
    label: str


class GameState(BaseModel):
    room_code: str
    host_id: str
    settings: RoomSettings = Field(default_factory=RoomSettings)
    started: bool = False
    turn_phase: TurnPhase = "lobby"
    players: list[Player] = Field(default_factory=list)
    turn_order: list[str] = Field(default_factory=list)
    current_turn_index: int = 0
    round_number: int = 1
    doubles_streak: int = 0
    last_dice: list[int] = Field(default_factory=lambda: [1, 1])
    rolled_this_turn: bool = False
    pozo_comunitario: int = 500
    ownerships: dict[int, PropertyOwnership] = Field(default_factory=dict)
    okupa_occupations: dict[int, OkupaStatus] = Field(default_factory=dict)
    blocked_tiles: dict[int, int] = Field(default_factory=dict)  # tile_index -> rounds_remaining
    corte_immunity_players: dict[str, int] = Field(default_factory=dict)  # player_id -> rounds
    active_global_event: ActiveGlobalEvent | None = None
    pending_buy_tile: int | None = None
    auction: AuctionState | None = None
    pending_rent: PendingRentDecision | None = None
    pending_reaction: PendingReaction | None = None
    pending_trade: TradeOffer | None = None
    last_card_reveal: CardReveal | None = None
    last_rent_payment: RentPaymentNotice | None = None
    winner_id: str | None = None
    logs: list[LogEntry] = Field(default_factory=list)
    chat: list[ChatMessage] = Field(default_factory=list)
