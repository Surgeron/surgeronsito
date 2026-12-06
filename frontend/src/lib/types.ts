export type TileType =
  | "corner_go"
  | "property"
  | "station"
  | "utility"
  | "special_hito"
  | "tax"
  | "joke_card"
  | "special_card"
  | "global_event"
  | "corner_jail"
  | "corner_free_parking"
  | "corner_go_to_jail";

export type TurnPhase =
  | "lobby"
  | "awaiting_roll"
  | "awaiting_buy_decision"
  | "auction"
  | "awaiting_rent_decision"
  | "awaiting_counter_reaction"
  | "awaiting_end_turn"
  | "game_over";

export type CardRarity = "normal" | "epic" | "mythic" | "chaos";
export type CardTiming = "turn" | "rent_decision" | "reaction";
export type LogKind = "info" | "card" | "event" | "auction" | "okupa" | "joke" | "danger";

export interface RoomSettings {
  free_parking_pot: boolean;
  auctions_enabled: boolean;
  chaos_mode: boolean;
  starting_cash: number;
  max_players: number;
}

export interface Tile {
  index: number;
  name: string;
  type: TileType;
  group: string;
  price: number;
  base_rent: number;
  house_cost: number;
  rent_levels: number[];
  tax_amount: number;
  hito_id: string | null;
  description: string;
}

export interface SpecialCardInstance {
  uid: string;
  card_id: string;
  name: string;
  description: string;
  counterweight: string;
  rarity: CardRarity;
  timing: CardTiming;
  requires_target_player: boolean;
  requires_target_tile: boolean;
  requires_own_tile: boolean;
}

export interface ActiveGlobalEvent {
  event_id: string;
  name: string;
  description: string;
  rounds_remaining: number;
  is_chaos: boolean;
}

export interface OkupaStatus {
  tile_index: number;
  squatter_id: string;
  turns_remaining: number;
  is_mega: boolean;
}

export interface AuctionState {
  tile_index: number;
  current_bid: number;
  highest_bidder_id: string | null;
  active_bidders: string[];
  passed_players: string[];
}

export interface PendingRentDecision {
  payer_id: string;
  owner_id: string;
  tile_index: number;
  amount: number;
  can_okupa: boolean;
  can_mega_okupa: boolean;
  can_amparo: boolean;
}

export interface PendingReaction {
  reaction_id: string;
  attacker_id: string;
  target_id: string;
  card_uid: string;
  card_id: string;
  card_name: string;
  summary: string;
  payload: Record<string, unknown>;
  expires_at: number;
  previous_phase: TurnPhase;
}

export interface Player {
  id: string;
  name: string;
  token: string;
  cash: number;
  position: number;
  in_jail: boolean;
  jail_turns: number;
  bankrupt: boolean;
  connected: boolean;
  hand: SpecialCardInstance[];
  hand_count?: number;
  played_card_this_turn: boolean;
  skip_next_rent_income: boolean;
  double_rent_rounds: number;
  double_rent_paid_count: number;
  okupa_tile: number | null;
  okupa_turns: number;
  eviction_attempted_this_turn: boolean;
}

export interface PropertyOwnership {
  owner_id: string;
  houses: number;
  mortgaged: boolean;
}

export interface LogEntry {
  id: string;
  timestamp: number;
  text: string;
  kind: LogKind;
}

export interface ChatMessage {
  id: string;
  player_id: string;
  player_name: string;
  token: string;
  text: string;
  timestamp: number;
}

export interface TradeOffer {
  id: string;
  from_player_id: string;
  to_player_id: string;
  offer_cash: number;
  offer_tiles: number[];
  request_cash: number;
  request_tiles: number[];
}

export interface CardReveal {
  id: string;
  kind: "special_card" | "joke" | "global_event";
  card_id: string;
  title: string;
  subtitle: string;
  description: string;
  counterweight: string;
  rarity: string;
  player_id: string | null;
}

export interface RentPaymentNotice {
  id: string;
  payer_id: string;
  receiver_id: string;
  tile_index: number;
  amount: number;
  label: string;
}

export interface GameState {
  room_code: string;
  host_id: string;
  settings: RoomSettings;
  started: boolean;
  turn_phase: TurnPhase;
  players: Player[];
  turn_order: string[];
  current_turn_index: number;
  round_number: number;
  doubles_streak: number;
  last_dice: number[];
  rolled_this_turn: boolean;
  pozo_comunitario: number;
  ownerships: Record<string, PropertyOwnership>;
  okupa_occupations: Record<string, OkupaStatus>;
  blocked_tiles: Record<string, number>;
  corte_immunity_players: Record<string, number>;
  active_global_event: ActiveGlobalEvent | null;
  pending_buy_tile: number | null;
  auction: AuctionState | null;
  pending_rent: PendingRentDecision | null;
  pending_reaction: PendingReaction | null;
  pending_trade: TradeOffer | null;
  last_card_reveal: CardReveal | null;
  last_rent_payment: RentPaymentNotice | null;
  winner_id: string | null;
  logs: LogEntry[];
  chat: ChatMessage[];
}

export interface RoomSession {
  room_code: string;
  player_id: string;
  session_token: string;
}
