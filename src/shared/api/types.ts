/**
 * API types strictly matching the Go backend contracts in QSlate-Back.
 * Reference: QSlate-Back/docs/auth.openapi.yaml, QSlate-Back/services/auth
 */

export interface User {
  id: number;
  email: string;
  username: string;
  created_at: string;
  display_name: string;
  email_verified: boolean;
}

export interface AuthSession {
  user: User;
  access_token: string;
  token_type: string;
  expires_in: number;
}

export interface LoginPayload {
  identifier: string;
  password: string;
}

export interface RegisterPayload {
  email: string;
  username: string;
  password: string;
}

export interface BackendErrorResponse {
  error: {
    code: string;
    message: string;
  };
}

export interface UserPreferencesDTO {
  theme: string;
  colorblind_mode: boolean;
}

export interface UserPreferencesPatchDTO {
  theme?: string;
  colorblind_mode?: boolean;
}

export type DiagnosticSeverity = 'error' | 'warning' | 'info';

export interface Diagnostic {
  line: number;
  column: number;
  end_line: number;
  end_column: number;
  severity: DiagnosticSeverity;
  message: string;
}

export interface DiagnosticsResponse {
  valid: boolean;
  diagnostics: Diagnostic[];
}

export interface StrategySummary {
  id: string;
  version_id: string;
  revision: number;
  name: string;
  created_at: string;
  updated_at: string;
  read_only?: boolean;
}

export interface StrategyPage {
  items: StrategySummary[];
  next_cursor?: string;
}

/** Declared strategy parameter (StrategyParameter in the OpenAPI spec). */
export interface StrategyParameterSchema {
  name: string;
  type: 'integer' | 'number' | 'boolean' | 'string';
  default: unknown;
  min?: number;
  max?: number;
  description: string;
}

export interface Strategy {
  id: string;
  version_id: string;
  revision: number;
  name: string;
  source: string;
  parameters: Record<string, unknown>;
  parameter_schema?: StrategyParameterSchema[];
  created_at: string;
  updated_at: string;
  read_only?: boolean;
}

export interface StrategyVersion {
  version_id: string;
  revision: number;
  name: string;
  source: string;
  parameters: Record<string, unknown>;
  restored_from?: string;
  created_at: string;
}

export interface StrategyVersionsPage {
  items: StrategyVersion[];
  next_cursor?: string;
}

export interface StrategyInput {
  name: string;
  source: string;
  parameters?: Record<string, unknown>;
}

export interface StrategyUpdateInput {
  base_version_id: string;
  source: string;
  name?: string;
  parameters?: Record<string, unknown>;
}

export interface StrategyRestoreInput {
  version_id: string;
  base_version_id: string;
}

// ---------------------------------------------------------------------------
// Marketplace Types & DTOs
// ---------------------------------------------------------------------------

export type MarketplaceItemKind = 'strategy' | 'widget';

export interface MarketplaceItem {
  id: string;
  kind: MarketplaceItemKind;
  version_id: string;
  author_id: number;
  name: string;
  description: string;
  category: string;
  visibility: string;
  revision: number;
  install_count: number;
  review_count: number;
  average_rating: number;
  created_at: string;
  updated_at: string;
}

export interface MarketplacePage {
  items: MarketplaceItem[];
  next_cursor?: string;
}

export interface MarketplaceCategory {
  id: string;
  name: string;
}

export interface MarketplaceCategoriesPage {
  items: MarketplaceCategory[];
  next_cursor?: string;
}

export interface MarketplaceReview {
  id: string;
  author_id: number;
  rating: number;
  comment: string;
  created_at: string;
}

export interface MarketplaceReviewInput {
  rating: number;
  comment?: string;
}

export interface MarketplaceReviewsPage {
  items: MarketplaceReview[];
  next_cursor?: string;
}

export interface MarketplacePublishInput {
  kind: MarketplaceItemKind;
  resource_id: string;
  version_id: string;
  name: string;
  description: string;
  category: string;
  visibility?: string;
}

export interface MarketplacePatchInput {
  base_revision: number;
  name?: string;
  description?: string;
  category?: string;
  visibility?: string;
  version_id?: string;
}

export interface MarketplaceInstallation {
  item_id: string;
  version_id: string;
  kind: string;
  catalog_id: string;
  installed_at: string;
  name?: string;
  language?: string;
  source?: string;
  configuration?: unknown;
}

export interface MarketplaceFilter {
  q?: string;
  kind?: string;
  category?: string;
  cursor?: string;
  limit?: number;
}

// ---------------------------------------------------------------------------
// Widgets Service Types & DTOs (/qslate/v1/widgets/*)
// ---------------------------------------------------------------------------

export type InstalledWidgetKind = 'core' | 'custom' | 'marketplace';

export interface InstalledWidget {
  id: string;
  version_id: string;
  kind: InstalledWidgetKind;
  name: string;
  language: string;
  created_at: string;
  updated_at: string;
  category?: string;
  subtitle?: string;
  min_w?: number;
  min_h?: number;
  default_w?: number;
  default_h?: number;
}

export interface InstalledWidgetsPage {
  items: InstalledWidget[];
  next_cursor?: string;
}

export interface CustomWidgetInput {
  name: string;
  language: string;
  source: string;
  configuration?: Record<string, unknown>;
}

export interface CustomWidget extends InstalledWidget {
  source: string;
  configuration: Record<string, unknown>;
}

export interface DashboardAddWidgetInput {
  widget_id: string;
  widget_version_id?: string;
  configuration?: Record<string, unknown>;
}

// ---------------------------------------------------------------------------
// Auth Service User Preferences & Runner API Keys (/qslate/v1/users/me/*)
// ---------------------------------------------------------------------------

export type UserPreferences = UserPreferencesDTO;
export type UserPreferencesPatch = UserPreferencesPatchDTO;

export interface APIKeyDto {
  id: string;
  name: string;
  scopes: string[];
  created_at: string;
  expires_at: string;
  revoked_at?: string | null;
}

export interface APIKeyInputDto {
  name: string;
  scopes?: string[];
  expires_in_days?: number;
}

export interface NewAPIKeyDto {
  key: APIKeyDto;
  secret: string;
}

export interface APIKeysPageDto {
  items: APIKeyDto[];
}

// ---------------------------------------------------------------------------
// Lab Service Backtest Runs & Telemetry (/qslate/v1/backtests/*)
// ---------------------------------------------------------------------------

export type BacktestStatus =
  'queued' | 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';

/**
 * Request body of POST /qslate/v1/backtests/run (RunInput in the OpenAPI
 * contract). There is no date range or timeframe: the pinned dataset version
 * defines them.
 */
export interface BacktestRunPayload {
  strategy_id: string;
  strategy_version_id: string;
  dataset_id: string;
  dataset_version_id: string;
  /** Decimal amount encoded as a string, e.g. "10000.00". */
  initial_capital: string;
  /** Overrides merged by the backend over the strategy's saved parameters. */
  parameters?: Record<string, string | number | boolean>;
  /** Warm-up bars before the first signal (1–10000, default 20). */
  window?: number;
  /** Fee per trade as a fraction of the notional (0–0.1, 0.001 = 0.1 %). */
  commission_rate?: number;
  /** Slippage in basis points (0–1000). */
  slippage_bps?: number;
  /** Inclusive UTC start of the test period (with `period_end`). */
  period_start?: string;
  /** Exclusive UTC end of the test period, at most 366 days later. */
  period_end?: string;
}

export interface BacktestRunInput {
  strategy_id: string;
  strategy_version_id?: string;
  dataset_id: string;
  dataset_version_id?: string;
  start_date?: string;
  end_date?: string;
  initial_capital?: string | number;
  initial_cash?: number;
  parameters?: Record<string, unknown>;
  execution_target?: string;
  window?: number;
  strategy_name?: string;
  commission_rate?: number;
  slippage_bps?: number;
}

export interface BacktestJob {
  backtest_id: string;
  status: BacktestStatus;
  progress: number;
  input: BacktestRunInput;
  optimization_id?: string;
  created_at: string;
  updated_at: string;
  error?: string;
}

export interface BacktestRunsPage {
  items: BacktestJob[];
  next_cursor?: string;
}

export interface BacktestSummaryMetrics {
  sharpe_ratio?: number;
  total_return?: number;
  max_drawdown?: number;
  win_rate?: number;
  trades_count?: number;
  profit_factor?: number;
  volatility?: number;
  [key: string]: unknown;
}

export interface BacktestSummary {
  backtest_id: string;
  metrics: BacktestSummaryMetrics;
  strategy_version_id?: string;
  dataset_version_id?: string;
}

export interface ExportJob {
  readonly job_id: string;
  readonly status: 'queued' | 'running' | 'completed' | 'failed';
  readonly download_url: string | null;
  readonly expires_at: string | null;
}

export interface BacktestArtifactPage<T = unknown> {
  items: T[];
  next_cursor?: string;
}

export interface BacktestLogItem {
  message: string;
}

export interface BacktestLogsPage {
  items: BacktestLogItem[];
  next_cursor?: string;
}

// ---------------------------------------------------------------------------
// Lab Service Parameter Optimization (/qslate/v1/backtests/optimize)
// ---------------------------------------------------------------------------

export type OptimizationMethod = 'grid_search' | 'monte_carlo';

export interface BacktestOptimizeInput {
  run: BacktestRunPayload;
  method: OptimizationMethod;
  search_space: Record<string, number[]>;
  max_runs: number;
  seed?: number;
}

export interface OptimizationBatch {
  optimization_id: string;
  seed?: number;
  backtests: BacktestJob[];
}

// ---------------------------------------------------------------------------
// Market Data Custom Datasets (/qslate/v1/data/custom)
// ---------------------------------------------------------------------------

export type CustomDatasetStatus =
  'uploaded' | 'mapped' | 'validating' | 'ready' | 'failed';

export interface CustomDatasetColumnMapping {
  timestamp_column: string;
  timezone: string;
  timestamp_unit: string;
  columns: {
    open: string;
    high: string;
    low: string;
    close: string;
    volume?: string;
  };
}

export interface CustomDatasetMappingPayload extends CustomDatasetColumnMapping {
  base_version_id: string;
}

export interface CustomDataset {
  id: string;
  version_id: string;
  name: string;
  status: CustomDatasetStatus;
  format: 'csv' | 'parquet';
  columns: string[];
  preview?: string[][];
  row_count: number;
  mapping?: CustomDatasetColumnMapping;
  sha256?: string;
  symbol: string;
  error?: string;
  created_at: string;
  updated_at: string;
}

export interface CustomDatasetsPage {
  items: CustomDataset[];
  next_cursor?: string;
}

export interface CustomDatasetValidationJob {
  job_id: string;
  dataset_id: string;
  version_id: string;
  status: string;
  error?: string;
}

// ---------------------------------------------------------------------------
// Market Data History & Symbols (/qslate/v1/data/symbols, /qslate/v1/data/history)
// ---------------------------------------------------------------------------

export interface MarketSymbol {
  symbol: string;
  name: string;
  dataset_id?: string;
  version_id?: string;
  /** Candle length of the dataset: `15m`, `1h`, `1d`… */
  resolution?: string;
  live: boolean;
}

export interface MarketSymbolsPage {
  items: MarketSymbol[];
  next_cursor?: string | null;
}

export interface MarketCandle {
  time: string;
  open: string;
  high: string;
  low: string;
  close: string;
  volume: string;
}

export interface MarketHistory {
  symbol: string;
  resolution: string;
  items: MarketCandle[];
  next_cursor?: string | null;
}

export interface MarketHistoryParams {
  symbol: string;
  resolution: string;
  start: string;
  end: string;
  cursor?: string;
  limit?: number;
  version_id?: string;
}

export interface MarketTick {
  id: string;
  symbol: string;
  time: string;
  price: string;
  quantity: string;
}

// ---------------------------------------------------------------------------
// Workspace Dashboards & Server-Side Layouts (/qslate/v1/dashboards)
// ---------------------------------------------------------------------------

export interface DashboardSummary {
  id: string;
  title: string;
  description: string;
  tags: string[];
  revision: number;
  created_at: string;
  updated_at: string;
}

export interface DashboardLayoutItem {
  instance_id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface DashboardWidgetInstance {
  instance_id: string;
  widget_id: string;
  widget_version_id: string;
  configuration?: Record<string, unknown>;
}

export interface Dashboard extends DashboardSummary {
  widgets: DashboardWidgetInstance[];
  layout: DashboardLayoutItem[];
}

export interface DashboardsPage {
  items: DashboardSummary[];
  next_cursor?: string;
}

export interface DashboardLayoutUpdatePayload {
  revision: number;
  items: DashboardLayoutItem[];
}

// ---------------------------------------------------------------------------
// Backtest Run Comparison (/qslate/v1/backtests/compare)
// ---------------------------------------------------------------------------

export interface BacktestComparisonItem {
  backtest_id: string;
  strategy_version_id?: string;
  dataset_version_id?: string;
  metrics: {
    total_return?: number;
    sharpe_ratio?: number;
    max_drawdown?: number;
    win_rate?: number;
    profit_factor?: number;
    total_trades?: number;
    cagr?: number;
    sortino_ratio?: number;
    volatility?: number;
    [key: string]: unknown;
  };
}

export interface BacktestComparisonResponse {
  summaries: BacktestComparisonItem[];
}

// ---------------------------------------------------------------------------
// Identity & Recovery Flow (/qslate/v1/auth/*)
// ---------------------------------------------------------------------------

export interface AuthProvider {
  id: string;
  display_name: string;
  enabled?: boolean;
}

export interface AuthProvidersResponse {
  providers: AuthProvider[];
}
