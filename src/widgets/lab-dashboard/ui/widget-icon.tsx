import {
  CalendarDays,
  ChartArea,
  ChartCandlestick,
  ChartColumn,
  ChartLine,
  Gauge,
  List,
  MonitorPlay,
  SquareFunction,
  Target,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';

import {
  type BuiltInWidgetType,
  isCustomWidgetType,
  type LabWidgetType,
} from '@/entities/widget';

const ICONS = {
  'net-return': TrendingUp,
  'max-drawdown': TrendingDown,
  sharpe: Gauge,
  'win-rate': Target,
  'capital-chart': ChartLine,
  'price-chart': ChartCandlestick,
  replay: MonitorPlay,
  drawdowns: ChartArea,
  'monthly-returns': CalendarDays,
  'trade-distribution': ChartColumn,
  trades: List,
  'formula-editor': SquareFunction,
} as const satisfies Record<BuiltInWidgetType, typeof TrendingUp>;

export function WidgetIcon({ type }: { readonly type: LabWidgetType }) {
  const Icon = isCustomWidgetType(type) ? ChartLine : ICONS[type];
  return <Icon aria-hidden="true" />;
}
