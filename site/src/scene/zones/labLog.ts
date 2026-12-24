import { dataScience } from '../../content';

const { series } = dataScience, mean = series.reduce((a, b) => a + b, 0) / series.length;

/** What the Data Lab's terminal keeps typing while nobody sits at it. */
export const LOG = [
  '> showmerain --run',
  'fetch open-meteo ... timeout',
  'fallback: cached hourly set',
  `rain events: ${series.length}`,
  'pipeline ok',
  '> events.rain_mm.describe()',
  `mean ${mean.toFixed(1)}  max ${Math.max(...series)}`,
  '> plot --recorder',
  'drawing...',
];
